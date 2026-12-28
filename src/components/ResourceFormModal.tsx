import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { App, Form, Input, InputNumber, Modal, Select, Switch } from "antd";
import RemoteSearchSelect from "./RemoteSearchSelect";
import type { RemoteSearchOption } from "./RemoteSearchSelect";

export type ResourceFieldType =
  | "text"
  | "textarea"
  | "number"
  | "switch"
  | "json"
  | "select"
  | "multiselect";

export interface ResourceField {
  name: string;
  label: string;
  type: ResourceFieldType;
  required?: boolean;
  options?: { value: string; label: string }[];
  placeholder?: string;
  allowNull?: boolean;
  help?: string;
  defaultValue?: unknown;
  remoteSearch?: (search: string) => Promise<RemoteSearchOption[]>;
}

interface Props {
  open: boolean;
  title: string;
  fields: ResourceField[];
  initialValues?: Record<string, unknown> | null;
  fixedValues?: Record<string, unknown>;
  loading?: boolean;
  onCancel: () => void;
  onSubmit: (values: Record<string, unknown>) => Promise<void> | void;
}

function initialValueFor(field: ResourceField, values?: Record<string, unknown> | null) {
  const value = values?.[field.name];
  if (value === undefined || value === null) {
    if (field.type === "switch") return Boolean(field.defaultValue ?? false);
    if (field.type === "multiselect") return field.defaultValue ?? [];
    if (field.type === "json") {
      return field.defaultValue !== undefined ? JSON.stringify(field.defaultValue, null, 2) : "";
    }
    if (field.defaultValue !== undefined) return field.defaultValue;
    return undefined;
  }
  if (field.type === "json") {
    return JSON.stringify(value, null, 2);
  }
  return value;
}

export default function ResourceFormModal({
  open,
  title,
  fields,
  initialValues,
  fixedValues,
  loading,
  onCancel,
  onSubmit,
}: Props) {
  const [form] = Form.useForm<Record<string, unknown>>();
  const { message } = App.useApp();
  const fieldsRef = useRef(fields);

  useEffect(() => {
    fieldsRef.current = fields;
  }, [fields]);

  useEffect(() => {
    if (!open) return;
    const values: Record<string, unknown> = {};
    fieldsRef.current.forEach((field) => {
      values[field.name] = initialValueFor(field, initialValues);
    });
    form.resetFields();
    form.setFieldsValue(values);
  }, [open, initialValues, form]);

  const handleFinish = async (rawValues: Record<string, unknown>) => {
    const payload: Record<string, unknown> = {};
    for (const field of fields) {
      const value = rawValues[field.name];
      if (field.type === "json") {
        const text = typeof value === "string" ? value.trim() : value;
        if (text === undefined || text === null || text === "") {
          if (field.required) {
            form.setFields([{ name: field.name, errors: ["Введите JSON"] }]);
            return;
          }
          payload[field.name] = null;
          continue;
        }
        try {
          payload[field.name] = JSON.parse(String(text));
        } catch {
          form.setFields([{ name: field.name, errors: ["Некорректный JSON"] }]);
          return;
        }
        continue;
      }
      if (field.type === "switch") {
        payload[field.name] = Boolean(value);
        continue;
      }
      if (field.type === "number") {
        payload[field.name] =
          value === undefined || value === null || value === ""
            ? (field.defaultValue !== undefined ? field.defaultValue : null)
            : Number(value);
        continue;
      }
      if (field.type === "multiselect") {
        payload[field.name] = Array.isArray(value) ? value : field.defaultValue ?? [];
        continue;
      }
      if (field.type === "select") {
        payload[field.name] =
          value === undefined || value === ""
            ? (field.defaultValue !== undefined ? field.defaultValue : null)
            : value;
        continue;
      }
      if (value === undefined || value === null || value === "") {
        payload[field.name] =
          field.defaultValue !== undefined
            ? field.defaultValue
            : field.allowNull === false
              ? ""
              : null;
      } else {
        payload[field.name] = value;
      }
    }
    const result = { ...payload, ...(fixedValues || {}) };
    try {
      await onSubmit(result);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Ошибка сохранения");
    }
  };

  return (
    <Modal
      open={open}
      title={title}
      okText="Сохранить"
      cancelText="Отмена"
      confirmLoading={loading}
      onCancel={onCancel}
      onOk={() => form.submit()}
      forceRender
      width={720}
    >
      <Form form={form} layout="vertical" onFinish={handleFinish}>
        {fields.map((field) => {
          const rules = field.required && field.type !== "switch"
            ? [{ required: true, message: `Заполните поле «${field.label}»` }]
            : undefined;
          let control: ReactNode;
          if (field.type === "textarea" || field.type === "json") {
            control = (
              <Input.TextArea
                rows={field.type === "json" ? 4 : 3}
                placeholder={field.placeholder || (field.type === "json" ? "JSON" : undefined)}
                style={field.type === "json" ? { fontFamily: "monospace" } : undefined}
              />
            );
          } else if (field.type === "number") {
            control = <InputNumber style={{ width: "100%" }} />;
          } else if (field.type === "switch") {
            control = <Switch />;
          } else if (field.type === "select") {
            control = field.remoteSearch ? (
              <RemoteSearchSelect
                remoteSearch={field.remoteSearch}
                initialOptions={field.options}
                placeholder={field.placeholder}
                allowClear={field.allowNull !== false && !field.required}
              />
            ) : (
              <Select
                allowClear={field.allowNull !== false && !field.required}
                options={field.options || []}
                placeholder={field.placeholder}
                showSearch
                optionFilterProp="label"
              />
            );
          } else if (field.type === "multiselect") {
            control = (
              <Select
                mode="multiple"
                allowClear
                options={field.options || []}
                placeholder={field.placeholder}
                optionFilterProp="label"
              />
            );
          } else {
            control = <Input placeholder={field.placeholder} />;
          }
          return (
            <Form.Item
              key={field.name}
              name={field.name}
              label={field.label}
              rules={rules}
              valuePropName={field.type === "switch" ? "checked" : "value"}
              extra={field.help}
            >
              {control}
            </Form.Item>
          );
        })}
      </Form>
    </Modal>
  );
}

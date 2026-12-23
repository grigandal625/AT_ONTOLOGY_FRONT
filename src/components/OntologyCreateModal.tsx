import { useEffect } from "react";
import { Alert, Form, Input, Modal, Radio, Select } from "antd";
import type { OntologyModel } from "../types/api";

export interface CreateOntologyPayload {
  name: string;
  label?: string | null;
  description?: string | null;
  imports: string[];
  is_public: boolean;
}

interface Props {
  open: boolean;
  hasToken: boolean;
  models: OntologyModel[];
  loading?: boolean;
  onCancel: () => void;
  onSubmit: (data: CreateOntologyPayload) => Promise<void> | void;
}

interface FormValues {
  name: string;
  label?: string;
  description?: string;
  imports?: string[];
  is_public: boolean;
}

export default function OntologyCreateModal({
  open,
  hasToken,
  models,
  loading,
  onCancel,
  onSubmit,
}: Props) {
  const [form] = Form.useForm<FormValues>();

  useEffect(() => {
    if (!open) return;
    form.setFieldsValue({
      name: "",
      label: "",
      description: "",
      imports: [],
      is_public: !hasToken,
    });
  }, [open, hasToken, form]);

  return (
    <Modal
      open={open}
      title="Создать онтологию"
      okText="Создать"
      cancelText="Отмена"
      confirmLoading={loading}
      onCancel={onCancel}
      onOk={() => form.submit()}
      forceRender
    >
      {!hasToken ? (
        <Alert
          type="info"
          showIcon
          message="Без токена можно создать только открытую онтологию"
          style={{ marginBottom: 12 }}
        />
      ) : null}
      <Form
        form={form}
        layout="vertical"
        onFinish={(values) => {
          void onSubmit({
            name: values.name.trim(),
            label: values.label?.trim() || null,
            description: values.description?.trim() || null,
            imports: values.imports || [],
            is_public: values.is_public,
          });
        }}
      >
        <Form.Item
          name="name"
          label="Имя (уникальный идентификатор)"
          rules={[{ required: true, message: "Введите имя онтологии" }]}
        >
          <Input maxLength={255} />
        </Form.Item>
        <Form.Item name="label" label="Название">
          <Input maxLength={255} />
        </Form.Item>
        <Form.Item name="description" label="Описание">
          <Input.TextArea rows={3} />
        </Form.Item>
        <Form.Item name="imports" label="Импортируемые модели онтологий">
          <Select
            mode="multiple"
            allowClear
            optionFilterProp="label"
            options={models.map((model) => ({
              value: model.id,
              label: model.label || model.name,
            }))}
          />
        </Form.Item>
        <Form.Item name="is_public" label="Видимость">
          <Radio.Group>
            <Radio value={true}>Открытая</Radio>
            <Radio value={false} disabled={!hasToken}>
              Личная
            </Radio>
          </Radio.Group>
        </Form.Item>
      </Form>
    </Modal>
  );
}

import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate, useParams } from "react-router";
import {
  Alert,
  App,
  Button,
  Card,
  Modal,
  Popconfirm,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Typography,
} from "antd";
import type { TableProps } from "antd";
import { ArrowLeftOutlined, DownloadOutlined, PlusOutlined } from "@ant-design/icons";
import { useSelector } from "react-redux";
import type { RootState } from "../redux/store";
import { getErrorMessage } from "../api/client";
import { downloadFile } from "../api/download";
import {
  collectModelFamily,
  createConstraint,
  createDataType,
  createRelationshipType,
  createRelationshipTypeArtifact,
  createRelationshipTypeProperty,
  createVertexType,
  createVertexTypeArtifact,
  createVertexTypeProperty,
  deleteConstraint,
  deleteDataType,
  deleteRelationshipType,
  deleteRelationshipTypeArtifact,
  deleteRelationshipTypeProperty,
  deleteVertexType,
  deleteVertexTypeArtifact,
  deleteVertexTypeProperty,
  getModel,
  listConstraints,
  listDataTypes,
  listRelationshipTypeArtifacts,
  listRelationshipTypeProperties,
  listRelationshipTypes,
  listVertexTypeArtifacts,
  listVertexTypeProperties,
  listVertexTypes,
  updateConstraint,
  updateDataType,
  updateRelationshipType,
  updateRelationshipTypeArtifact,
  updateRelationshipTypeProperty,
  updateVertexType,
  updateVertexTypeArtifact,
  updateVertexTypeProperty,
} from "../api/models";
import ResourceFormModal from "../components/ResourceFormModal";
import type { ResourceField } from "../components/ResourceFormModal";
import type {
  Constraint,
  DataType,
  OntologyModel,
  RelationshipType,
  VertexType,
} from "../types/api";
import { formatCell, nameMap, namedOptions } from "../utils/format";

const CONSTRAINT_NAMES = [
  "less",
  "grater",
  "less_or_equals",
  "grater_or_equals",
  "equals",
  "not_equals",
  "included",
  "not_included",
  "in_range",
  "not_in_range",
  "contains",
  "not_contains",
  "starts_with",
  "ends_with",
  "matches",
  "not_matches",
  "length",
  "min_length",
  "max_length",
];

type EntityKind = "dataType" | "vertexType" | "relationshipType";
type SubKind = "vertexProps" | "vertexArtifacts" | "relProps" | "relArtifacts";
type SubItem = Record<string, unknown> & {
  id: string;
  name?: string;
  label?: string | null;
  description?: string | null;
};

interface EntityFormState {
  kind: EntityKind;
  editing?: DataType | VertexType | RelationshipType;
}

interface SubModalState {
  kind: SubKind;
  parent: VertexType | RelationshipType;
}

interface SubFormState {
  kind: SubKind;
  parent: VertexType | RelationshipType;
  editing?: SubItem;
}

interface ConstraintModalState {
  dataType: DataType;
  items: Constraint[];
}

interface ConstraintFormState {
  dataType: DataType;
  editing?: Constraint;
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  return Array.from(new Map(items.map((item) => [item.id, item])).values());
}

export default function ModelDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const me = useSelector((state: RootState) => state.me.me);
  const isSuperuser = Boolean(me?.is_superuser);

  const [model, setModel] = useState<OntologyModel | null>(null);
  const [dataTypes, setDataTypes] = useState<DataType[]>([]);
  const [vertexTypes, setVertexTypes] = useState<VertexType[]>([]);
  const [relationshipTypes, setRelationshipTypes] = useState<RelationshipType[]>([]);
  const [familyDataTypes, setFamilyDataTypes] = useState<DataType[]>([]);
  const [familyVertexTypes, setFamilyVertexTypes] = useState<VertexType[]>([]);
  const [familyRelationshipTypes, setFamilyRelationshipTypes] = useState<RelationshipType[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [entityForm, setEntityForm] = useState<EntityFormState | null>(null);
  const [subModal, setSubModal] = useState<SubModalState | null>(null);
  const [subItems, setSubItems] = useState<SubItem[]>([]);
  const [subLoading, setSubLoading] = useState(false);
  const [subForm, setSubForm] = useState<SubFormState | null>(null);
  const [constraintModal, setConstraintModal] = useState<ConstraintModalState | null>(null);
  const [constraintForm, setConstraintForm] = useState<ConstraintFormState | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const loadedModel = await getModel(id);
      setModel(loadedModel);
      const modelIds = await collectModelFamily([loadedModel.id]);
      const perModel = await Promise.all(
        modelIds.map(async (modelId) => {
          const [dts, vts, rts] = await Promise.all([
            listDataTypes({ ontology_model: modelId }),
            listVertexTypes({ ontology_model: modelId }),
            listRelationshipTypes({ ontology_model: modelId }),
          ]);
          return { modelId, dts, vts, rts };
        }),
      );
      const own = perModel.find((entry) => entry.modelId === loadedModel.id);
      setDataTypes(own?.dts || []);
      setVertexTypes(own?.vts || []);
      setRelationshipTypes(own?.rts || []);
      setFamilyDataTypes(uniqueById(perModel.flatMap((entry) => entry.dts)));
      setFamilyVertexTypes(uniqueById(perModel.flatMap((entry) => entry.vts)));
      setFamilyRelationshipTypes(uniqueById(perModel.flatMap((entry) => entry.rts)));
    } catch (err) {
      message.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, message]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const loadConstraints = async (dataType: DataType) => {
    try {
      const items = await listConstraints({ data_type: dataType.id });
      setConstraintModal({ dataType, items });
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  const loadSub = async (kind: SubKind, parent: VertexType | RelationshipType) => {
    setSubLoading(true);
    try {
      let items: unknown[];
      if (kind === "vertexProps") {
        items = await listVertexTypeProperties(parent.id);
      } else if (kind === "vertexArtifacts") {
        items = await listVertexTypeArtifacts(parent.id);
      } else if (kind === "relProps") {
        items = await listRelationshipTypeProperties(parent.id);
      } else {
        items = await listRelationshipTypeArtifacts(parent.id);
      }
      setSubItems(items as SubItem[]);
    } catch (err) {
      message.error(getErrorMessage(err));
    } finally {
      setSubLoading(false);
    }
  };

  const openSub = (kind: SubKind, parent: VertexType | RelationshipType) => {
    setSubModal({ kind, parent });
    setSubItems([]);
    void loadSub(kind, parent);
  };

  const reloadSub = async (state: SubModalState) => {
    await loadSub(state.kind, state.parent);
  };

  const entityFields = (state: EntityFormState): { fields: ResourceField[]; fixed: Record<string, unknown> } => {
    const fixed = { ontology_model: id };
    if (state.kind === "dataType") {
      const editing = state.editing as DataType | undefined;
      return {
        fixed,
        fields: [
          { name: "name", label: "Имя", type: "text", required: true },
          { name: "label", label: "Название", type: "text" },
          { name: "description", label: "Описание", type: "textarea" },
          {
            name: "derived_from",
            label: "Наследуется от",
            type: "select",
            allowNull: true,
            options: namedOptions(familyDataTypes, editing?.id),
          },
          { name: "object_schema", label: "JSON-схема (object_schema)", type: "json" },
        ],
      };
    }
    if (state.kind === "vertexType") {
      const editing = state.editing as VertexType | undefined;
      return {
        fixed,
        fields: [
          { name: "name", label: "Имя", type: "text", required: true },
          { name: "label", label: "Название", type: "text" },
          { name: "description", label: "Описание", type: "textarea" },
          {
            name: "derived_from",
            label: "Наследуется от",
            type: "select",
            allowNull: true,
            options: namedOptions(familyVertexTypes, editing?.id),
          },
          { name: "metadata", label: "Метаданные (JSON)", type: "json" },
        ],
      };
    }
    const editing = state.editing as RelationshipType | undefined;
    return {
      fixed,
      fields: [
        { name: "name", label: "Имя", type: "text", required: true },
        { name: "label", label: "Название", type: "text" },
        { name: "description", label: "Описание", type: "textarea" },
        {
          name: "derived_from",
          label: "Наследуется от",
          type: "select",
          allowNull: true,
          options: namedOptions(familyRelationshipTypes, editing?.id),
        },
        { name: "metadata", label: "Метаданные (JSON)", type: "json" },
        {
          name: "valid_source_types",
          label: "Допустимые типы источников",
          type: "multiselect",
          options: namedOptions(familyVertexTypes),
        },
        {
          name: "valid_target_types",
          label: "Допустимые типы целей",
          type: "multiselect",
          options: namedOptions(familyVertexTypes),
        },
      ],
    };
  };

  const subFields = (state: SubFormState): { fields: ResourceField[]; fixed: Record<string, unknown> } => {
    const isVertex = state.kind === "vertexProps" || state.kind === "vertexArtifacts";
    const fixed = { [isVertex ? "vertex_type" : "relationship_type"]: state.parent.id };
    const baseFields: ResourceField[] = [
      { name: "name", label: "Имя", type: "text", required: true },
      { name: "label", label: "Название", type: "text" },
      { name: "description", label: "Описание", type: "textarea" },
    ];
    if (state.kind === "vertexProps" || state.kind === "relProps") {
      return {
        fixed,
        fields: [
          ...baseFields,
          {
            name: "type",
            label: "Тип данных",
            type: "select",
            allowNull: true,
            options: namedOptions(familyDataTypes),
          },
          { name: "required", label: "Обязательное", type: "switch" },
          { name: "default", label: "Значение по умолчанию (JSON)", type: "json" },
          { name: "initializable", label: "Инициализируемое", type: "switch", defaultValue: true },
          { name: "allows_multiple", label: "Множественное", type: "switch", defaultValue: true },
          { name: "min_assignments", label: "Мин. количество", type: "number", allowNull: true },
          { name: "max_assignments", label: "Макс. количество", type: "number", allowNull: true },
        ],
      };
    }
    return {
      fixed,
      fields: [
        ...baseFields,
        { name: "default_path", label: "Путь по умолчанию", type: "text" },
        { name: "default_content", label: "Содержимое (base64)", type: "textarea" },
        {
          name: "mime_type",
          label: "MIME-тип",
          type: "text",
          placeholder: "application/octet-stream",
          defaultValue: "application/octet-stream",
        },
        { name: "required", label: "Обязательное", type: "switch" },
        { name: "allows_multiple", label: "Множественное", type: "switch", defaultValue: true },
        { name: "min_assignments", label: "Мин. количество", type: "number", allowNull: true },
        { name: "max_assignments", label: "Макс. количество", type: "number", allowNull: true },
      ],
    };
  };

  const handleEntitySubmit = async (values: Record<string, unknown>) => {
    if (!entityForm) return;
    setSaving(true);
    try {
      if (entityForm.kind === "dataType") {
        if (entityForm.editing) {
          await updateDataType(entityForm.editing.id, values);
        } else {
          await createDataType(values);
        }
      } else if (entityForm.kind === "vertexType") {
        if (entityForm.editing) {
          await updateVertexType(entityForm.editing.id, values);
        } else {
          await createVertexType(values);
        }
      } else if (entityForm.editing) {
        await updateRelationshipType(entityForm.editing.id, values);
      } else {
        await createRelationshipType(values);
      }
      message.success("Сохранено");
      setEntityForm(null);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleSubSubmit = async (values: Record<string, unknown>) => {
    if (!subForm) return;
    setSaving(true);
    try {
      const editingId = subForm.editing?.id;
      if (subForm.kind === "vertexProps") {
        if (editingId) await updateVertexTypeProperty(editingId, values);
        else await createVertexTypeProperty(values);
      } else if (subForm.kind === "vertexArtifacts") {
        if (editingId) await updateVertexTypeArtifact(editingId, values);
        else await createVertexTypeArtifact(values);
      } else if (subForm.kind === "relProps") {
        if (editingId) await updateRelationshipTypeProperty(editingId, values);
        else await createRelationshipTypeProperty(values);
      } else if (editingId) {
        await updateRelationshipTypeArtifact(editingId, values);
      } else {
        await createRelationshipTypeArtifact(values);
      }
      message.success("Сохранено");
      setSubForm(null);
      if (subModal) await reloadSub(subModal);
    } finally {
      setSaving(false);
    }
  };

  const handleConstraintSubmit = async (values: Record<string, unknown>) => {
    if (!constraintForm) return;
    setSaving(true);
    try {
      if (constraintForm.editing) {
        await updateConstraint(constraintForm.editing.id, values);
      } else {
        await createConstraint(values);
      }
      message.success("Сохранено");
      const dataType = constraintForm.dataType;
      setConstraintForm(null);
      await loadConstraints(dataType);
    } finally {
      setSaving(false);
    }
  };

  const handleEntityDelete = async (kind: EntityKind, entityId: string) => {
    try {
      if (kind === "dataType") await deleteDataType(entityId);
      else if (kind === "vertexType") await deleteVertexType(entityId);
      else await deleteRelationshipType(entityId);
      message.success("Удалено");
      await load();
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  const handleSubDelete = async (kind: SubKind, itemId: string) => {
    try {
      if (kind === "vertexProps") await deleteVertexTypeProperty(itemId);
      else if (kind === "vertexArtifacts") await deleteVertexTypeArtifact(itemId);
      else if (kind === "relProps") await deleteRelationshipTypeProperty(itemId);
      else await deleteRelationshipTypeArtifact(itemId);
      message.success("Удалено");
      if (subModal) await reloadSub(subModal);
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  const handleExport = async () => {
    if (!model) return;
    try {
      await downloadFile(`/api/ontology-models/${model.id}/export/`, `${model.name}.yaml`);
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  if (loading && !model) {
    return (
      <div className="page-container">
        <Spin />
      </div>
    );
  }

  const dataTypeNames = nameMap(familyDataTypes);
  const vertexTypeNames = nameMap(familyVertexTypes);
  const relationshipTypeNames = nameMap(familyRelationshipTypes);

  const dataTypeColumns: TableProps<DataType>["columns"] = [
    { title: "Имя", dataIndex: "name", key: "name" },
    { title: "Название", dataIndex: "label", key: "label", render: (v: string | null) => v || "—" },
    {
      title: "Наследуется от",
      dataIndex: "derived_from",
      key: "derived_from",
      render: (v: string | null) => (v ? dataTypeNames[v] || v : "—"),
    },
    {
      title: "Схема",
      dataIndex: "object_schema",
      key: "object_schema",
      render: (v: unknown) => formatCell(v, 40),
    },
    ...(isSuperuser
      ? [
          {
            title: "Действия",
            key: "actions",
            width: 280,
            render: (_: unknown, record: DataType) => (
              <Space wrap>
                <Button type="link" onClick={() => setEntityForm({ kind: "dataType", editing: record })}>
                  Изменить
                </Button>
                <Button type="link" onClick={() => void loadConstraints(record)}>
                  Ограничения
                </Button>
                <Popconfirm
                  title="Удалить тип данных?"
                  okText="Удалить"
                  cancelText="Отмена"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => void handleEntityDelete("dataType", record.id)}
                >
                  <Button type="link" danger>
                    Удалить
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]
      : []),
  ];

  const vertexTypeColumns: TableProps<VertexType>["columns"] = [
    { title: "Имя", dataIndex: "name", key: "name" },
    { title: "Название", dataIndex: "label", key: "label", render: (v: string | null) => v || "—" },
    {
      title: "Наследуется от",
      dataIndex: "derived_from",
      key: "derived_from",
      render: (v: string | null) => (v ? vertexTypeNames[v] || v : "—"),
    },
    { title: "Описание", dataIndex: "description", key: "description", render: (v: string | null) => v || "—" },
    ...(isSuperuser
      ? [
          {
            title: "Действия",
            key: "actions",
            width: 380,
            render: (_: unknown, record: VertexType) => (
              <Space wrap>
                <Button type="link" onClick={() => setEntityForm({ kind: "vertexType", editing: record })}>
                  Изменить
                </Button>
                <Button type="link" onClick={() => openSub("vertexProps", record)}>
                  Свойства
                </Button>
                <Button type="link" onClick={() => openSub("vertexArtifacts", record)}>
                  Артефакты
                </Button>
                <Popconfirm
                  title="Удалить тип вершины?"
                  okText="Удалить"
                  cancelText="Отмена"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => void handleEntityDelete("vertexType", record.id)}
                >
                  <Button type="link" danger>
                    Удалить
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]
      : []),
  ];

  const relationshipTypeColumns: TableProps<RelationshipType>["columns"] = [
    { title: "Имя", dataIndex: "name", key: "name" },
    { title: "Название", dataIndex: "label", key: "label", render: (v: string | null) => v || "—" },
    {
      title: "Наследуется от",
      dataIndex: "derived_from",
      key: "derived_from",
      render: (v: string | null) => (v ? relationshipTypeNames[v] || v : "—"),
    },
    {
      title: "Допустимые источники",
      dataIndex: "valid_source_types",
      key: "valid_source_types",
      render: (ids: string[]) => (ids.length ? ids.map((item) => vertexTypeNames[item] || item).join(", ") : "—"),
    },
    {
      title: "Допустимые цели",
      dataIndex: "valid_target_types",
      key: "valid_target_types",
      render: (ids: string[]) => (ids.length ? ids.map((item) => vertexTypeNames[item] || item).join(", ") : "—"),
    },
    ...(isSuperuser
      ? [
          {
            title: "Действия",
            key: "actions",
            width: 380,
            render: (_: unknown, record: RelationshipType) => (
              <Space wrap>
                <Button
                  type="link"
                  onClick={() => setEntityForm({ kind: "relationshipType", editing: record })}
                >
                  Изменить
                </Button>
                <Button type="link" onClick={() => openSub("relProps", record)}>
                  Свойства
                </Button>
                <Button type="link" onClick={() => openSub("relArtifacts", record)}>
                  Артефакты
                </Button>
                <Popconfirm
                  title="Удалить тип связи?"
                  okText="Удалить"
                  cancelText="Отмена"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => void handleEntityDelete("relationshipType", record.id)}
                >
                  <Button type="link" danger>
                    Удалить
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="page-container">
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate("/models")}>
            К списку моделей
          </Button>
          {model ? (
            <>
              <Typography.Title level={3} style={{ margin: 0 }}>
                {model.label || model.name}
              </Typography.Title>
              <Tag>{model.name}</Tag>
              <Button icon={<DownloadOutlined />} onClick={() => void handleExport()}>
                Экспорт
              </Button>
            </>
          ) : null}
        </Space>

        {!isSuperuser ? (
          <Alert
            type="info"
            showIcon
            message="Просмотр доступен всем; изменение составляющих модели — только суперпользователю."
          />
        ) : null}

        <Card>
          <Tabs
            items={[
              {
                key: "data-types",
                label: `Типы данных (${dataTypes.length})`,
                children: (
                  <>
                    {isSuperuser ? (
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        style={{ marginBottom: 12 }}
                        onClick={() => setEntityForm({ kind: "dataType" })}
                      >
                        Добавить тип данных
                      </Button>
                    ) : null}
                    <Table rowKey="id" dataSource={dataTypes} columns={dataTypeColumns} pagination={false} />
                  </>
                ),
              },
              {
                key: "vertex-types",
                label: `Типы вершин (${vertexTypes.length})`,
                children: (
                  <>
                    {isSuperuser ? (
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        style={{ marginBottom: 12 }}
                        onClick={() => setEntityForm({ kind: "vertexType" })}
                      >
                        Добавить тип вершины
                      </Button>
                    ) : null}
                    <Table rowKey="id" dataSource={vertexTypes} columns={vertexTypeColumns} pagination={false} />
                  </>
                ),
              },
              {
                key: "relationship-types",
                label: `Типы связей (${relationshipTypes.length})`,
                children: (
                  <>
                    {isSuperuser ? (
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        style={{ marginBottom: 12 }}
                        onClick={() => setEntityForm({ kind: "relationshipType" })}
                      >
                        Добавить тип связи
                      </Button>
                    ) : null}
                    <Table
                      rowKey="id"
                      dataSource={relationshipTypes}
                      columns={relationshipTypeColumns}
                      pagination={false}
                    />
                  </>
                ),
              },
            ]}
          />
        </Card>
      </Space>

      <ResourceFormModal
        open={Boolean(entityForm)}
        title={
          entityForm
            ? `${entityForm.editing ? "Изменить" : "Создать"} ${
                entityForm.kind === "dataType"
                  ? "тип данных"
                  : entityForm.kind === "vertexType"
                    ? "тип вершины"
                    : "тип связи"
              }`
            : ""
        }
        fields={entityForm ? entityFields(entityForm).fields : []}
        initialValues={
          entityForm?.editing ? (entityForm.editing as unknown as Record<string, unknown>) : null
        }
        fixedValues={entityForm ? entityFields(entityForm).fixed : undefined}
        loading={saving}
        onCancel={() => setEntityForm(null)}
        onSubmit={handleEntitySubmit}
      />

      <ResourceFormModal
        open={Boolean(subForm)}
        title={
          subForm
            ? `${subForm.editing ? "Изменить" : "Создать"} ${
                subForm.kind.endsWith("Props") ? "свойство" : "артефакт"
              }`
            : ""
        }
        fields={subForm ? subFields(subForm).fields : []}
        initialValues={subForm?.editing || null}
        fixedValues={subForm ? subFields(subForm).fixed : undefined}
        loading={saving}
        onCancel={() => setSubForm(null)}
        onSubmit={handleSubSubmit}
      />

      <ResourceFormModal
        open={Boolean(constraintForm)}
        title={constraintForm?.editing ? "Изменить ограничение" : "Создать ограничение"}
        fields={[
          {
            name: "name",
            label: "Ограничение",
            type: "select",
            required: true,
            options: CONSTRAINT_NAMES.map((name) => ({ value: name, label: name })),
          },
          { name: "data", label: "Данные ограничения (JSON)", type: "json", required: true },
        ]}
        initialValues={constraintForm?.editing ? (constraintForm.editing as unknown as Record<string, unknown>) : null}
        fixedValues={constraintForm ? { data_type: constraintForm.dataType.id } : undefined}
        loading={saving}
        onCancel={() => setConstraintForm(null)}
        onSubmit={handleConstraintSubmit}
      />

      <SubModal
        subModal={subModal}
        subItems={subItems}
        subLoading={subLoading}
        isSuperuser={isSuperuser}
        onClose={() => {
          setSubModal(null);
          setSubItems([]);
        }}
        onAdd={(modal) => setSubForm({ kind: modal.kind, parent: modal.parent })}
        onEdit={(modal, item) => setSubForm({ kind: modal.kind, parent: modal.parent, editing: item })}
        onDelete={(kind, itemId) => void handleSubDelete(kind, itemId)}
      />

      <ConstraintModal
        constraintModal={constraintModal}
        isSuperuser={isSuperuser}
        onClose={() => setConstraintModal(null)}
        onAdd={(dataType) => setConstraintForm({ dataType })}
        onEdit={(dataType, item) => setConstraintForm({ dataType, editing: item })}
        onDelete={async (item) => {
          try {
            await deleteConstraint(item.id);
            message.success("Удалено");
            if (constraintModal) await loadConstraints(constraintModal.dataType);
          } catch (err) {
            message.error(getErrorMessage(err));
          }
        }}
      />
    </div>
  );
}

function SubModal({
  subModal,
  subItems,
  subLoading,
  isSuperuser,
  onClose,
  onAdd,
  onEdit,
  onDelete,
}: {
  subModal: SubModalState | null;
  subItems: SubItem[];
  subLoading: boolean;
  isSuperuser: boolean;
  onClose: () => void;
  onAdd: (state: SubModalState) => void;
  onEdit: (state: SubModalState, item: SubItem) => void;
  onDelete: (kind: SubKind, itemId: string) => void;
}) {
  const isProps = subModal?.kind.endsWith("Props");
  const columns: TableProps<SubItem>["columns"] = [
    { title: "Имя", dataIndex: "name", key: "name" },
    { title: "Название", dataIndex: "label", key: "label", render: (v: unknown) => formatCell(v) },
    isProps
      ? { title: "Обязательное", dataIndex: "required", key: "required", render: (v: unknown) => (v ? "да" : "нет") }
      : { title: "Путь", dataIndex: "default_path", key: "default_path", render: (v: unknown) => formatCell(v) },
    ...(isSuperuser
      ? [
          {
            title: "Действия",
            key: "actions",
            width: 220,
            render: (_: unknown, record: SubItem) => (
              <Space>
                {subModal ? (
                  <Button type="link" onClick={() => onEdit(subModal, record)}>
                    Изменить
                  </Button>
                ) : null}
                <Popconfirm
                  title="Удалить запись?"
                  okText="Удалить"
                  cancelText="Отмена"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => subModal && onDelete(subModal.kind, record.id)}
                >
                  <Button type="link" danger>
                    Удалить
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]
      : []),
  ];

  return (
    <ModalShell
      open={Boolean(subModal)}
      title={
        subModal
          ? `${subModal.kind.endsWith("Props") ? "Свойства" : "Артефакты"}: ${subModal.parent.name}`
          : ""
      }
      onClose={onClose}
    >
      {isSuperuser && subModal ? (
        <Button
          type="primary"
          icon={<PlusOutlined />}
          style={{ marginBottom: 12 }}
          onClick={() => onAdd(subModal)}
        >
          Добавить
        </Button>
      ) : null}
      <Table rowKey="id" loading={subLoading} dataSource={subItems} columns={columns} pagination={false} />
    </ModalShell>
  );
}

function ConstraintModal({
  constraintModal,
  isSuperuser,
  onClose,
  onAdd,
  onEdit,
  onDelete,
}: {
  constraintModal: ConstraintModalState | null;
  isSuperuser: boolean;
  onClose: () => void;
  onAdd: (dataType: DataType) => void;
  onEdit: (dataType: DataType, item: Constraint) => void;
  onDelete: (item: Constraint) => Promise<void>;
}) {
  const columns: TableProps<Constraint>["columns"] = [
    { title: "Ограничение", dataIndex: "name", key: "name" },
    { title: "Данные", dataIndex: "data", key: "data", render: (v: unknown) => formatCell(v) },
    ...(isSuperuser
      ? [
          {
            title: "Действия",
            key: "actions",
            width: 200,
            render: (_: unknown, record: Constraint) => (
              <Space>
                {constraintModal ? (
                  <Button type="link" onClick={() => onEdit(constraintModal.dataType, record)}>
                    Изменить
                  </Button>
                ) : null}
                <Popconfirm
                  title="Удалить ограничение?"
                  okText="Удалить"
                  cancelText="Отмена"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => void onDelete(record)}
                >
                  <Button type="link" danger>
                    Удалить
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]
      : []),
  ];

  return (
    <ModalShell
      open={Boolean(constraintModal)}
      title={constraintModal ? `Ограничения: ${constraintModal.dataType.name}` : ""}
      onClose={onClose}
    >
      {isSuperuser && constraintModal ? (
        <Button
          type="primary"
          icon={<PlusOutlined />}
          style={{ marginBottom: 12 }}
          onClick={() => onAdd(constraintModal.dataType)}
        >
          Добавить ограничение
        </Button>
      ) : null}
      <Table
        rowKey="id"
        dataSource={constraintModal?.items || []}
        columns={columns}
        pagination={false}
      />
    </ModalShell>
  );
}

function ModalShell({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal open={open} title={title} footer={null} width={900} onCancel={onClose}>
      {children}
    </Modal>
  );
}

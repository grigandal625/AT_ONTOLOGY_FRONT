import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  Alert,
  App,
  Button,
  Card,
  Modal,
  Popconfirm,
  Select,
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
import { collectModelFamily } from "../api/models";
import {
  createRelationship,
  createRelationshipArtifact,
  createRelationshipProperty,
  createVertex,
  createVertexArtifact,
  createVertexProperty,
  deleteRelationship,
  deleteRelationshipArtifact,
  deleteRelationshipProperty,
  deleteRelationshipsByType,
  deleteVertex,
  deleteVertexArtifact,
  deleteVertexProperty,
  getOntology,
  listRelationshipArtifacts,
  listRelationshipProperties,
  listRelationships,
  listVertexArtifacts,
  listVertexProperties,
  listVertices,
  updateRelationship,
  updateRelationshipArtifact,
  updateRelationshipProperty,
  updateVertex,
  updateVertexArtifact,
  updateVertexProperty,
} from "../api/ontologies";
import {
  listRelationshipTypeArtifacts,
  listRelationshipTypeProperties,
  listRelationshipTypes,
  listVertexTypeArtifacts,
  listVertexTypeProperties,
  listVertexTypes,
} from "../api/models";
import ResourceFormModal from "../components/ResourceFormModal";
import type { ResourceField } from "../components/ResourceFormModal";
import type { Ontology, Relationship, Vertex } from "../types/api";
import { formatCell, nameMap, namedOptions } from "../utils/format";

type EntityKind = "vertex" | "relationship";
type SubKind = "vertexProps" | "vertexArtifacts" | "relProps" | "relArtifacts";
type SubItem = Record<string, unknown> & {
  id: string;
  name?: string;
  label?: string | null;
  definition?: string;
};

interface EntityFormState {
  kind: EntityKind;
  editing?: Vertex | Relationship;
}

interface SubModalState {
  kind: SubKind;
  parent: Vertex | Relationship;
  definitions: SubItem[];
}

interface SubFormState {
  kind: SubKind;
  parent: Vertex | Relationship;
  editing?: SubItem;
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  return Array.from(new Map(items.map((item) => [item.id, item])).values());
}

export default function OntologyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const me = useSelector((state: RootState) => state.me.me);

  const [ontology, setOntology] = useState<Ontology | null>(null);
  const [vertices, setVertices] = useState<Vertex[]>([]);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [familyVertexTypes, setFamilyVertexTypes] = useState<
    { id: string; name: string; label?: string | null }[]
  >([]);
  const [familyRelationshipTypes, setFamilyRelationshipTypes] = useState<
    { id: string; name: string; label?: string | null }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bulkRelationshipTypeId, setBulkRelationshipTypeId] = useState<string | undefined>();
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const [entityForm, setEntityForm] = useState<EntityFormState | null>(null);
  const [subModal, setSubModal] = useState<SubModalState | null>(null);
  const [subItems, setSubItems] = useState<SubItem[]>([]);
  const [subLoading, setSubLoading] = useState(false);
  const [subForm, setSubForm] = useState<SubFormState | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const loadedOntology = await getOntology(id);
      setOntology(loadedOntology);
      const [loadedVertices, loadedRelationships] = await Promise.all([
        listVertices({ ontology: id }),
        listRelationships({ ontology: id }),
      ]);
      setVertices(loadedVertices);
      setRelationships(loadedRelationships);

      const modelIds = await collectModelFamily(loadedOntology.imports);
      const typeLists = await Promise.all(
        modelIds.map(async (modelId) => {
          const [vts, rts] = await Promise.all([
            listVertexTypes({ ontology_model: modelId }),
            listRelationshipTypes({ ontology_model: modelId }),
          ]);
          return { vts, rts };
        }),
      );
      setFamilyVertexTypes(uniqueById(typeLists.flatMap((entry) => entry.vts)));
      setFamilyRelationshipTypes(uniqueById(typeLists.flatMap((entry) => entry.rts)));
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

  const canWrite = Boolean(
    ontology &&
      (ontology.user_id === null || (me?.id !== null && me?.id === ontology.user_id)),
  );

  const fetchSubItems = async (kind: SubKind, parent: Vertex | Relationship): Promise<SubItem[]> => {
    let items: unknown[];
    if (kind === "vertexProps") {
      items = await listVertexProperties(parent.id);
    } else if (kind === "vertexArtifacts") {
      items = await listVertexArtifacts(parent.id);
    } else if (kind === "relProps") {
      items = await listRelationshipProperties(parent.id);
    } else {
      items = await listRelationshipArtifacts(parent.id);
    }
    return items as SubItem[];
  };

  const fetchSubDefinitions = async (
    kind: SubKind,
    parent: Vertex | Relationship,
  ): Promise<SubItem[]> => {
    let items: unknown[];
    if (kind === "vertexProps") {
      items = await listVertexTypeProperties(parent.type);
    } else if (kind === "vertexArtifacts") {
      items = await listVertexTypeArtifacts(parent.type);
    } else if (kind === "relProps") {
      items = await listRelationshipTypeProperties(parent.type);
    } else {
      items = await listRelationshipTypeArtifacts(parent.type);
    }
    return items as SubItem[];
  };

  const refreshSub = async (modal: SubModalState) => {
    try {
      setSubItems(await fetchSubItems(modal.kind, modal.parent));
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  const openSub = async (kind: SubKind, parent: Vertex | Relationship) => {
    setSubModal({ kind, parent, definitions: [] });
    setSubItems([]);
    setSubLoading(true);
    try {
      const [definitions, items] = await Promise.all([
        fetchSubDefinitions(kind, parent),
        fetchSubItems(kind, parent),
      ]);
      setSubModal({ kind, parent, definitions });
      setSubItems(items);
    } catch (err) {
      message.error(getErrorMessage(err));
    } finally {
      setSubLoading(false);
    }
  };

  const entityFields = (state: EntityFormState): { fields: ResourceField[]; fixed: Record<string, unknown> } => {
    const fixed = { ontology: id };
    if (state.kind === "vertex") {
      return {
        fixed,
        fields: [
          { name: "name", label: "Имя", type: "text", required: true },
          { name: "label", label: "Название", type: "text" },
          { name: "description", label: "Описание", type: "textarea" },
          {
            name: "type",
            label: "Тип вершины",
            type: "select",
            required: true,
            options: namedOptions(familyVertexTypes),
          },
          { name: "metadata", label: "Метаданные (JSON)", type: "json" },
        ],
      };
    }
    const vertexOptions = vertices.map((vertex) => ({
      value: vertex.id,
      label: vertex.label || vertex.name,
    }));
    return {
      fixed,
      fields: [
        { name: "name", label: "Имя", type: "text", required: true },
        { name: "label", label: "Название", type: "text" },
        { name: "description", label: "Описание", type: "textarea" },
        {
          name: "type",
          label: "Тип связи",
          type: "select",
          required: true,
          options: namedOptions(familyRelationshipTypes),
        },
        { name: "source", label: "Источник", type: "select", required: true, options: vertexOptions },
        { name: "target", label: "Цель", type: "select", required: true, options: vertexOptions },
        { name: "metadata", label: "Метаданные (JSON)", type: "json" },
      ],
    };
  };

  const subFields = (state: SubFormState): { fields: ResourceField[]; fixed: Record<string, unknown> } => {
    const isVertex = state.kind === "vertexProps" || state.kind === "vertexArtifacts";
    const fixed = { [isVertex ? "vertex" : "relationship"]: state.parent.id };
    const definitions = subModal?.definitions || [];
    const definitionOptions = definitions.map((item) => ({
      value: item.id,
      label: `${item.label || item.name || item.id}`,
    }));
    const baseFields: ResourceField[] = [
      {
        name: "definition",
        label: "Определение",
        type: "select",
        required: true,
        options: definitionOptions,
      },
    ];
    if (state.kind === "vertexProps" || state.kind === "relProps") {
      return {
        fixed,
        fields: [...baseFields, { name: "value", label: "Значение (JSON)", type: "json", required: true }],
      };
    }
    return {
      fixed,
      fields: [
        ...baseFields,
        { name: "path", label: "Путь", type: "text" },
        { name: "content", label: "Содержимое (base64)", type: "textarea" },
      ],
    };
  };

  const handleEntitySubmit = async (values: Record<string, unknown>) => {
    if (!entityForm) return;
    setSaving(true);
    try {
      if (entityForm.kind === "vertex") {
        if (entityForm.editing) await updateVertex(entityForm.editing.id, values);
        else await createVertex(values);
      } else if (entityForm.editing) {
        await updateRelationship(entityForm.editing.id, values);
      } else {
        await createRelationship(values);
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
        if (editingId) await updateVertexProperty(editingId, values);
        else await createVertexProperty(values);
      } else if (subForm.kind === "vertexArtifacts") {
        if (editingId) await updateVertexArtifact(editingId, values);
        else await createVertexArtifact(values);
      } else if (subForm.kind === "relProps") {
        if (editingId) await updateRelationshipProperty(editingId, values);
        else await createRelationshipProperty(values);
      } else if (editingId) {
        await updateRelationshipArtifact(editingId, values);
      } else {
        await createRelationshipArtifact(values);
      }
      message.success("Сохранено");
      setSubForm(null);
      if (subModal) await refreshSub(subModal);
    } finally {
      setSaving(false);
    }
  };

  const handleEntityDelete = async (kind: EntityKind, entityId: string) => {
    try {
      if (kind === "vertex") await deleteVertex(entityId);
      else await deleteRelationship(entityId);
      message.success("Удалено");
      await load();
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  const handleBulkDeleteByType = async (typeId: string) => {
    if (!id) return;
    setBulkDeleting(true);
    try {
      const result = await deleteRelationshipsByType(id, typeId);
      message.success(`Удалено связей: ${result.deleted}`);
      setBulkRelationshipTypeId(undefined);
      await load();
    } catch (err) {
      message.error(getErrorMessage(err));
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleSubDelete = async (kind: SubKind, itemId: string) => {
    try {
      if (kind === "vertexProps") await deleteVertexProperty(itemId);
      else if (kind === "vertexArtifacts") await deleteVertexArtifact(itemId);
      else if (kind === "relProps") await deleteRelationshipProperty(itemId);
      else await deleteRelationshipArtifact(itemId);
      message.success("Удалено");
      if (subModal) await refreshSub(subModal);
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  const handleExport = async () => {
    if (!ontology) return;
    try {
      await downloadFile(`/api/ontologies/${ontology.id}/export/`, `${ontology.name}.yaml`);
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  if (loading && !ontology) {
    return (
      <div className="page-container">
        <Spin />
      </div>
    );
  }

  const vertexTypeNames = nameMap(familyVertexTypes);
  const relationshipTypeNames = nameMap(familyRelationshipTypes);
  const vertexNames = nameMap(vertices);
  const definitionNames = nameMap(subModal?.definitions || []);
  const relationshipTypeUsage = relationships.reduce<Record<string, number>>((acc, rel) => {
    acc[rel.type] = (acc[rel.type] || 0) + 1;
    return acc;
  }, {});
  const bulkRelationshipTypeIds = Array.from(
    new Set([
      ...familyRelationshipTypes.map((item) => item.id),
      ...Object.keys(relationshipTypeUsage),
    ]),
  ).filter((typeId) => (relationshipTypeUsage[typeId] || 0) > 0);
  const bulkRelationshipTypeOptions = bulkRelationshipTypeIds.map((typeId) => ({
    value: typeId,
    label: `${relationshipTypeNames[typeId] || typeId} (${relationshipTypeUsage[typeId] || 0})`,
  }));
  const selectedBulkTypeLabel =
    bulkRelationshipTypeOptions.find((option) => option.value === bulkRelationshipTypeId)?.label ||
    bulkRelationshipTypeId ||
    "";

  const vertexColumns: TableProps<Vertex>["columns"] = [
    { title: "Имя", dataIndex: "name", key: "name" },
    { title: "Название", dataIndex: "label", key: "label", render: (v: string | null) => v || "—" },
    {
      title: "Тип",
      dataIndex: "type",
      key: "type",
      render: (v: string) => vertexTypeNames[v] || v,
    },
    { title: "Описание", dataIndex: "description", key: "description", render: (v: string | null) => v || "—" },
    ...(canWrite
      ? [
          {
            title: "Действия",
            key: "actions",
            width: 400,
            render: (_: unknown, record: Vertex) => (
              <Space wrap>
                <Button type="link" onClick={() => setEntityForm({ kind: "vertex", editing: record })}>
                  Изменить
                </Button>
                <Button type="link" onClick={() => void openSub("vertexProps", record)}>
                  Свойства
                </Button>
                <Button type="link" onClick={() => void openSub("vertexArtifacts", record)}>
                  Артефакты
                </Button>
                <Popconfirm
                  title="Удалить вершину?"
                  okText="Удалить"
                  cancelText="Отмена"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => void handleEntityDelete("vertex", record.id)}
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

  const relationshipColumns: TableProps<Relationship>["columns"] = [
    { title: "Имя", dataIndex: "name", key: "name" },
    { title: "Название", dataIndex: "label", key: "label", render: (v: string | null) => v || "—" },
    {
      title: "Тип",
      dataIndex: "type",
      key: "type",
      render: (v: string) => relationshipTypeNames[v] || v,
    },
    {
      title: "Источник",
      dataIndex: "source",
      key: "source",
      render: (v: string) => vertexNames[v] || v,
    },
    {
      title: "Цель",
      dataIndex: "target",
      key: "target",
      render: (v: string) => vertexNames[v] || v,
    },
    ...(canWrite
      ? [
          {
            title: "Действия",
            key: "actions",
            width: 420,
            render: (_: unknown, record: Relationship) => (
              <Space wrap>
                <Button
                  type="link"
                  onClick={() => setEntityForm({ kind: "relationship", editing: record })}
                >
                  Изменить
                </Button>
                <Button type="link" onClick={() => void openSub("relProps", record)}>
                  Свойства
                </Button>
                <Button type="link" onClick={() => void openSub("relArtifacts", record)}>
                  Артефакты
                </Button>
                <Popconfirm
                  title="Удалить связь?"
                  okText="Удалить"
                  cancelText="Отмена"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => void handleEntityDelete("relationship", record.id)}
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

  const subColumns: TableProps<SubItem>["columns"] = [
    {
      title: "Определение",
      dataIndex: "definition",
      key: "definition",
      render: (v: unknown) => (typeof v === "string" ? definitionNames[v] || v : formatCell(v)),
    },
    ...(subModal?.kind.endsWith("Props")
      ? [
          {
            title: "Значение",
            dataIndex: "value",
            key: "value",
            render: (v: unknown) => formatCell(v),
          },
        ]
      : [
          {
            title: "Путь",
            dataIndex: "path",
            key: "path",
            render: (v: unknown) => formatCell(v),
          },
          {
            title: "Содержимое",
            dataIndex: "content",
            key: "content",
            render: (v: unknown) => formatCell(v, 30),
          },
        ]),
    ...(canWrite && subModal
      ? [
          {
            title: "Действия",
            key: "actions",
            width: 220,
            render: (_: unknown, record: SubItem) => (
              <Space>
                <Button
                  type="link"
                  onClick={() => setSubForm({ kind: subModal.kind, parent: subModal.parent, editing: record })}
                >
                  Изменить
                </Button>
                <Popconfirm
                  title="Удалить запись?"
                  okText="Удалить"
                  cancelText="Отмена"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => void handleSubDelete(subModal.kind, record.id)}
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
        <Space wrap>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate("/ontologies")}>
            К списку онтологий
          </Button>
          {ontology ? (
            <>
              <Typography.Title level={3} style={{ margin: 0 }}>
                {ontology.label || ontology.name}
              </Typography.Title>
              <Tag>{ontology.name}</Tag>
              <Tag color={ontology.is_public ? "green" : "blue"}>
                {ontology.is_public ? "Открытая" : `Личная (${ontology.user_id ?? "—"})`}
              </Tag>
              <Button icon={<DownloadOutlined />} onClick={() => void handleExport()}>
                Экспорт
              </Button>
            </>
          ) : null}
        </Space>

        {!canWrite && ontology ? (
          <Alert
            type="info"
            showIcon
            message="Изменение этой онтологии доступно только её владельцу (после входа с токеном)."
          />
        ) : null}

        <Card>
          <Tabs
            items={[
              {
                key: "vertices",
                label: `Вершины (${vertices.length})`,
                children: (
                  <>
                    {canWrite ? (
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        style={{ marginBottom: 12 }}
                        onClick={() => setEntityForm({ kind: "vertex" })}
                      >
                        Добавить вершину
                      </Button>
                    ) : null}
                    <Table rowKey="id" dataSource={vertices} columns={vertexColumns} pagination={false} />
                  </>
                ),
              },
              {
                key: "relationships",
                label: `Связи (${relationships.length})`,
                children: (
                  <>
                    {canWrite ? (
                      <Space wrap style={{ marginBottom: 12 }}>
                        <Button
                          type="primary"
                          icon={<PlusOutlined />}
                          onClick={() => setEntityForm({ kind: "relationship" })}
                        >
                          Добавить связь
                        </Button>
                        <Select
                          style={{ minWidth: 260 }}
                          placeholder="Тип связей"
                          value={bulkRelationshipTypeId}
                          onChange={setBulkRelationshipTypeId}
                          options={bulkRelationshipTypeOptions}
                          allowClear
                          disabled={bulkRelationshipTypeOptions.length === 0}
                        />
                        <Popconfirm
                          title={
                            selectedBulkTypeLabel
                              ? `Удалить все связи типа «${selectedBulkTypeLabel}»?`
                              : "Удалить все связи выбранного типа?"
                          }
                          description="Действие нельзя отменить."
                          okText="Удалить"
                          cancelText="Отмена"
                          okButtonProps={{ danger: true }}
                          disabled={!bulkRelationshipTypeId}
                          onConfirm={() => {
                            if (bulkRelationshipTypeId) {
                              void handleBulkDeleteByType(bulkRelationshipTypeId);
                            }
                          }}
                        >
                          <Button danger loading={bulkDeleting} disabled={!bulkRelationshipTypeId}>
                            Удалить все связи типа
                          </Button>
                        </Popconfirm>
                      </Space>
                    ) : null}
                    <Table
                      rowKey="id"
                      dataSource={relationships}
                      columns={relationshipColumns}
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
                entityForm.kind === "vertex" ? "вершину" : "связь"
              }`
            : ""
        }
        fields={entityForm ? entityFields(entityForm).fields : []}
        initialValues={entityForm?.editing ? (entityForm.editing as unknown as Record<string, unknown>) : null}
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

      <Modal
        open={Boolean(subModal)}
        title={
          subModal
            ? `${subModal.kind.endsWith("Props") ? "Свойства" : "Артефакты"}: ${subModal.parent.name}`
            : ""
        }
        footer={null}
        width={900}
        onCancel={() => {
          setSubModal(null);
          setSubItems([]);
        }}
      >
        {canWrite && subModal ? (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            style={{ marginBottom: 12 }}
            onClick={() => setSubForm({ kind: subModal.kind, parent: subModal.parent })}
          >
            Добавить
          </Button>
        ) : null}
        <Table
          rowKey="id"
          loading={subLoading}
          dataSource={subItems}
          columns={subColumns}
          pagination={false}
        />
      </Modal>
    </div>
  );
}

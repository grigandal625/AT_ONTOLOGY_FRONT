import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  Alert,
  App,
  Button,
  Card,
  Input,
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
import { fetchAllPages, fetchPageWithRecovery, getErrorMessage } from "../api/client";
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
  listRelationshipTypeCounts,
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
import RemoteSearchSelect from "../components/RemoteSearchSelect";
import type { RemoteSearchOption } from "../components/RemoteSearchSelect";
import ResourceFormModal from "../components/ResourceFormModal";
import type { ResourceField } from "../components/ResourceFormModal";
import type { Ontology, Paginated, Relationship, Vertex } from "../types/api";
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

const SERVER_PAGINATION_OPTIONS = [20, 50, 100, 200];

export default function OntologyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const me = useSelector((state: RootState) => state.me.me);

  const [ontology, setOntology] = useState<Ontology | null>(null);
  const [familyVertexTypes, setFamilyVertexTypes] = useState<
    { id: string; name: string; label?: string | null }[]
  >([]);
  const [familyRelationshipTypes, setFamilyRelationshipTypes] = useState<
    { id: string; name: string; label?: string | null }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [vertices, setVertices] = useState<Vertex[]>([]);
  const [verticesTotal, setVerticesTotal] = useState(0);
  const [verticesLoading, setVerticesLoading] = useState(true);
  const [vertexPage, setVertexPage] = useState(1);
  const [vertexPageSize, setVertexPageSize] = useState(50);
  const [vertexSearch, setVertexSearch] = useState("");
  const [vertexTypeFilter, setVertexTypeFilter] = useState<string | undefined>();
  const verticesRequestRef = useRef(0);

  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [relationshipsTotal, setRelationshipsTotal] = useState(0);
  const [relationshipsLoading, setRelationshipsLoading] = useState(true);
  const [relPage, setRelPage] = useState(1);
  const [relPageSize, setRelPageSize] = useState(50);
  const [relSearch, setRelSearch] = useState("");
  const [relTypeFilter, setRelTypeFilter] = useState<string | undefined>();
  const [relSourceFilter, setRelSourceFilter] = useState<string | undefined>();
  const [relTargetFilter, setRelTargetFilter] = useState<string | undefined>();
  const relationshipsRequestRef = useRef(0);
  const [typeCounts, setTypeCounts] = useState<{ type: string; count: number }[]>([]);
  const [bulkRelationshipTypeId, setBulkRelationshipTypeId] = useState<string | undefined>();
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const [entityForm, setEntityForm] = useState<EntityFormState | null>(null);
  const [subModal, setSubModal] = useState<SubModalState | null>(null);
  const [subItems, setSubItems] = useState<SubItem[]>([]);
  const [subTotal, setSubTotal] = useState(0);
  const [subPage, setSubPage] = useState(1);
  const [subPageSize, setSubPageSize] = useState(50);
  const [subLoading, setSubLoading] = useState(false);
  const subRequestRef = useRef(0);
  const [subForm, setSubForm] = useState<SubFormState | null>(null);

  const loadOntologyAndFamily = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const loadedOntology = await getOntology(id);
      setOntology(loadedOntology);
      const modelIds = await collectModelFamily(loadedOntology.imports);
      const typeLists = await Promise.all(
        modelIds.map(async (modelId) => {
          const [vts, rts] = await Promise.all([
            fetchAllPages((page) =>
              listVertexTypes({ ontology_model: modelId, page, page_size: 1000 }),
            ),
            fetchAllPages((page) =>
              listRelationshipTypes({ ontology_model: modelId, page, page_size: 1000 }),
            ),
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
      void loadOntologyAndFamily();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadOntologyAndFamily]);

  const loadVertices = useCallback(
    async (pageOverride?: number) => {
      if (!id) return;
      const requestId = ++verticesRequestRef.current;
      const page = pageOverride ?? vertexPage;
      setVerticesLoading(true);
      try {
        const { page: resolvedPage, data: response } = await fetchPageWithRecovery(
          (requestedPage) =>
            listVertices({
              ontology: id,
              type: vertexTypeFilter,
              search: vertexSearch || undefined,
              page: requestedPage,
              page_size: vertexPageSize,
            }),
          page,
          vertexPageSize,
        );
        if (requestId !== verticesRequestRef.current) return;
        if (resolvedPage !== page) setVertexPage(resolvedPage);
        setVertices(response.results);
        setVerticesTotal(response.count);
      } catch (err) {
        if (requestId === verticesRequestRef.current) {
          message.error(getErrorMessage(err));
        }
      } finally {
        if (requestId === verticesRequestRef.current) setVerticesLoading(false);
      }
    },
    [id, vertexPage, vertexPageSize, vertexSearch, vertexTypeFilter, message],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadVertices();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadVertices]);

  const loadRelationships = useCallback(
    async (pageOverride?: number) => {
      if (!id) return;
      const requestId = ++relationshipsRequestRef.current;
      const page = pageOverride ?? relPage;
      setRelationshipsLoading(true);
      try {
        const { page: resolvedPage, data: response } = await fetchPageWithRecovery(
          (requestedPage) =>
            listRelationships({
              ontology: id,
              type: relTypeFilter,
              source: relSourceFilter,
              target: relTargetFilter,
              search: relSearch || undefined,
              page: requestedPage,
              page_size: relPageSize,
            }),
          page,
          relPageSize,
        );
        if (requestId !== relationshipsRequestRef.current) return;
        if (resolvedPage !== page) setRelPage(resolvedPage);
        setRelationships(response.results);
        setRelationshipsTotal(response.count);
      } catch (err) {
        if (requestId === relationshipsRequestRef.current) {
          message.error(getErrorMessage(err));
        }
      } finally {
        if (requestId === relationshipsRequestRef.current) setRelationshipsLoading(false);
      }
    },
    [
      id,
      relPage,
      relPageSize,
      relSearch,
      relTypeFilter,
      relSourceFilter,
      relTargetFilter,
      message,
    ],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadRelationships();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadRelationships]);

  const loadTypeCounts = useCallback(async () => {
    if (!id) return;
    try {
      setTypeCounts(await listRelationshipTypeCounts(id));
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  }, [id, message]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadTypeCounts();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadTypeCounts]);

  const canWrite = Boolean(
    ontology &&
      (ontology.user_id === null || (me?.id !== null && me?.id === ontology.user_id)),
  );

  const fetchSubItems = (
    kind: SubKind,
    parent: Vertex | Relationship,
    page: number,
    pageSize: number,
  ): Promise<Paginated<SubItem>> => {
    const params = { page, page_size: pageSize };
    if (kind === "vertexProps") {
      return listVertexProperties(parent.id, params) as unknown as Promise<Paginated<SubItem>>;
    }
    if (kind === "vertexArtifacts") {
      return listVertexArtifacts(parent.id, params) as unknown as Promise<Paginated<SubItem>>;
    }
    if (kind === "relProps") {
      return listRelationshipProperties(parent.id, params) as unknown as Promise<Paginated<SubItem>>;
    }
    return listRelationshipArtifacts(parent.id, params) as unknown as Promise<Paginated<SubItem>>;
  };

  const fetchSubDefinitions = async (
    kind: SubKind,
    parent: Vertex | Relationship,
  ): Promise<SubItem[]> => {
    let items: unknown[];
    if (kind === "vertexProps") {
      items = await fetchAllPages((page) =>
        listVertexTypeProperties(parent.type, { page, page_size: 1000 }),
      );
    } else if (kind === "vertexArtifacts") {
      items = await fetchAllPages((page) =>
        listVertexTypeArtifacts(parent.type, { page, page_size: 1000 }),
      );
    } else if (kind === "relProps") {
      items = await fetchAllPages((page) =>
        listRelationshipTypeProperties(parent.type, { page, page_size: 1000 }),
      );
    } else {
      items = await fetchAllPages((page) =>
        listRelationshipTypeArtifacts(parent.type, { page, page_size: 1000 }),
      );
    }
    return items as SubItem[];
  };

  const loadSubPage = async (
    kind: SubKind,
    parent: Vertex | Relationship,
    page: number,
    pageSize: number,
  ) => {
    const requestId = ++subRequestRef.current;
    setSubLoading(true);
    try {
      const { page: resolvedPage, data } = await fetchPageWithRecovery(
        (requestedPage) => fetchSubItems(kind, parent, requestedPage, pageSize),
        page,
        pageSize,
      );
      if (requestId !== subRequestRef.current) return;
      if (resolvedPage !== page) setSubPage(resolvedPage);
      setSubItems(data.results);
      setSubTotal(data.count);
    } catch (err) {
      if (requestId === subRequestRef.current) message.error(getErrorMessage(err));
    } finally {
      if (requestId === subRequestRef.current) setSubLoading(false);
    }
  };

  const refreshSub = async (
    modal: SubModalState,
    page = subPage,
    pageSize = subPageSize,
  ) => {
    await loadSubPage(modal.kind, modal.parent, page, pageSize);
  };

  const openSub = async (kind: SubKind, parent: Vertex | Relationship) => {
    const requestId = ++subRequestRef.current;
    setSubModal({ kind, parent, definitions: [] });
    setSubItems([]);
    setSubTotal(0);
    setSubPage(1);
    setSubLoading(true);
    try {
      const [definitions, pageData] = await Promise.all([
        fetchSubDefinitions(kind, parent),
        fetchPageWithRecovery(
          (requestedPage) => fetchSubItems(kind, parent, requestedPage, subPageSize),
          1,
          subPageSize,
        ),
      ]);
      if (requestId !== subRequestRef.current) return;
      setSubModal({ kind, parent, definitions });
      setSubItems(pageData.data.results);
      setSubTotal(pageData.data.count);
    } catch (err) {
      if (requestId === subRequestRef.current) message.error(getErrorMessage(err));
    } finally {
      if (requestId === subRequestRef.current) setSubLoading(false);
    }
  };

  const remoteVertexSearch = async (search: string): Promise<RemoteSearchOption[]> => {
    if (!id) return [];
    const response = await listVertices({
      ontology: id,
      search: search || undefined,
      page_size: 20,
    });
    return response.results.map((vertex) => ({
      value: vertex.id,
      label: vertex.label || vertex.name,
    }));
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
    const editing = state.editing as Relationship | undefined;
    const sourceOption: RemoteSearchOption[] = editing
      ? [
          {
            value: editing.source,
            label: editing.source_label || editing.source_name || editing.source,
          },
        ]
      : [];
    const targetOption: RemoteSearchOption[] = editing
      ? [
          {
            value: editing.target,
            label: editing.target_label || editing.target_name || editing.target,
          },
        ]
      : [];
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
        {
          name: "source",
          label: "Источник",
          type: "select",
          required: true,
          options: sourceOption,
          remoteSearch: remoteVertexSearch,
          placeholder: "Начните вводить имя вершины",
        },
        {
          name: "target",
          label: "Цель",
          type: "select",
          required: true,
          options: targetOption,
          remoteSearch: remoteVertexSearch,
          placeholder: "Начните вводить имя вершины",
        },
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
      if (entityForm.kind === "vertex") {
        await loadVertices();
      } else {
        await loadRelationships();
        await loadTypeCounts();
      }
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
      if (kind === "vertex") {
        await loadVertices();
      } else {
        await loadRelationships();
        await loadTypeCounts();
      }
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
      await loadRelationships();
      await loadTypeCounts();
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
  const definitionNames = nameMap(subModal?.definitions || []);
  const bulkRelationshipTypeOptions = typeCounts.map(({ type, count }) => ({
    value: type,
    label: `${relationshipTypeNames[type] || type} (${count})`,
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
      render: (v: string, record: Relationship) =>
        record.source_label || record.source_name || v,
    },
    {
      title: "Цель",
      dataIndex: "target",
      key: "target",
      render: (v: string, record: Relationship) =>
        record.target_label || record.target_name || v,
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
                label: `Вершины (${verticesTotal})`,
                children: (
                  <>
                    <Space wrap style={{ marginBottom: 12 }}>
                      {canWrite ? (
                        <Button
                          type="primary"
                          icon={<PlusOutlined />}
                          onClick={() => setEntityForm({ kind: "vertex" })}
                        >
                          Добавить вершину
                        </Button>
                      ) : null}
                      <Input.Search
                        allowClear
                        placeholder="Поиск по вершинам"
                        style={{ width: 260 }}
                        onSearch={(value) => {
                          setVertexSearch(value.trim());
                          setVertexPage(1);
                        }}
                      />
                      <Select
                        style={{ minWidth: 220 }}
                        placeholder="Тип вершины"
                        value={vertexTypeFilter}
                        onChange={(value) => {
                          setVertexTypeFilter(value);
                          setVertexPage(1);
                        }}
                        options={namedOptions(familyVertexTypes)}
                        allowClear
                      />
                    </Space>
                    <Table
                      rowKey="id"
                      loading={verticesLoading}
                      dataSource={vertices}
                      columns={vertexColumns}
                      pagination={{
                        current: vertexPage,
                        pageSize: vertexPageSize,
                        total: verticesTotal,
                        showSizeChanger: true,
                        pageSizeOptions: SERVER_PAGINATION_OPTIONS,
                        showTotal: (total) => `Всего: ${total}`,
                      }}
                      onChange={(pagination) => {
                        setVertexPage(pagination.current ?? 1);
                        setVertexPageSize(pagination.pageSize ?? 50);
                      }}
                    />
                  </>
                ),
              },
              {
                key: "relationships",
                label: `Связи (${relationshipsTotal})`,
                children: (
                  <>
                    <Space wrap style={{ marginBottom: 12 }}>
                      {canWrite ? (
                        <Button
                          type="primary"
                          icon={<PlusOutlined />}
                          onClick={() => setEntityForm({ kind: "relationship" })}
                        >
                          Добавить связь
                        </Button>
                      ) : null}
                      <Input.Search
                        allowClear
                        placeholder="Поиск по связям"
                        style={{ width: 260 }}
                        onSearch={(value) => {
                          setRelSearch(value.trim());
                          setRelPage(1);
                        }}
                      />
                      <Select
                        style={{ minWidth: 220 }}
                        placeholder="Тип связи"
                        value={relTypeFilter}
                        onChange={(value) => {
                          setRelTypeFilter(value);
                          setRelPage(1);
                        }}
                        options={namedOptions(familyRelationshipTypes)}
                        allowClear
                      />
                      <div style={{ width: 220 }}>
                        <RemoteSearchSelect
                          remoteSearch={remoteVertexSearch}
                          value={relSourceFilter}
                          onChange={(value) => {
                            setRelSourceFilter(value);
                            setRelPage(1);
                          }}
                          placeholder="Источник"
                          allowClear
                        />
                      </div>
                      <div style={{ width: 220 }}>
                        <RemoteSearchSelect
                          remoteSearch={remoteVertexSearch}
                          value={relTargetFilter}
                          onChange={(value) => {
                            setRelTargetFilter(value);
                            setRelPage(1);
                          }}
                          placeholder="Цель"
                          allowClear
                        />
                      </div>
                    </Space>
                    {canWrite ? (
                      <Space wrap style={{ marginBottom: 12 }}>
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
                      loading={relationshipsLoading}
                      dataSource={relationships}
                      columns={relationshipColumns}
                      pagination={{
                        current: relPage,
                        pageSize: relPageSize,
                        total: relationshipsTotal,
                        showSizeChanger: true,
                        pageSizeOptions: SERVER_PAGINATION_OPTIONS,
                        showTotal: (total) => `Всего: ${total}`,
                      }}
                      onChange={(pagination) => {
                        setRelPage(pagination.current ?? 1);
                        setRelPageSize(pagination.pageSize ?? 50);
                      }}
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
          subRequestRef.current += 1;
          setSubModal(null);
          setSubItems([]);
          setSubTotal(0);
          setSubPage(1);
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
          pagination={{
            current: subPage,
            pageSize: subPageSize,
            total: subTotal,
            showSizeChanger: true,
            pageSizeOptions: SERVER_PAGINATION_OPTIONS,
            showTotal: (total) => `Всего: ${total}`,
          }}
          onChange={(pagination) => {
            const nextPage = pagination.current ?? 1;
            const nextPageSize = pagination.pageSize ?? 50;
            setSubPage(nextPage);
            setSubPageSize(nextPageSize);
            if (subModal) void refreshSub(subModal, nextPage, nextPageSize);
          }}
        />
      </Modal>
    </div>
  );
}

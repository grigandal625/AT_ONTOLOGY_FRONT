import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { App, Button, Card, Input, Popconfirm, Space, Table, Tabs, Tag, Typography } from "antd";
import type { TableProps } from "antd";
import { DownloadOutlined, PlusOutlined, UploadOutlined } from "@ant-design/icons";
import { fetchAllPages, fetchPageWithRecovery, getAuthToken, getErrorMessage } from "../api/client";
import { downloadFile } from "../api/download";
import { listModels } from "../api/models";
import {
  createOntology,
  deleteOntology,
  importOntology,
  listOntologies,
  updateOntology,
} from "../api/ontologies";
import ImportModal from "../components/ImportModal";
import OntologyCreateModal from "../components/OntologyCreateModal";
import ResourceFormModal from "../components/ResourceFormModal";
import type { ResourceField } from "../components/ResourceFormModal";
import type { CreateOntologyPayload } from "../components/OntologyCreateModal";
import type { Ontology, OntologyModel } from "../types/api";

type OntologyTab = "public" | "personal";

export default function OntologiesPage() {
  const navigate = useNavigate();
  const { message } = App.useApp();
  const hasToken = Boolean(getAuthToken());
  const [activeTab, setActiveTab] = useState<OntologyTab>("public");
  const [ontologies, setOntologies] = useState<Ontology[]>([]);
  const [models, setModels] = useState<OntologyModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const requestRef = useRef(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingOntology, setEditingOntology] = useState<Ontology | null>(null);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);

  const loadOntologies = useCallback(
    async (pageOverride?: number) => {
      const requestId = ++requestRef.current;
      const currentPage = pageOverride ?? page;
      setLoading(true);
      try {
        const { page: resolvedPage, data: response } = await fetchPageWithRecovery(
          (requestedPage) =>
            listOntologies({
              scope: activeTab,
              search: search || undefined,
              page: requestedPage,
              page_size: pageSize,
            }),
          currentPage,
          pageSize,
        );
        if (requestId !== requestRef.current) return;
        if (resolvedPage !== currentPage) setPage(resolvedPage);
        setOntologies(response.results);
        setTotal(response.count);
      } catch (err) {
        if (requestId === requestRef.current) message.error(getErrorMessage(err));
      } finally {
        if (requestId === requestRef.current) setLoading(false);
      }
    },
    [activeTab, search, page, pageSize, message],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadOntologies();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadOntologies]);

  useEffect(() => {
    void fetchAllPages((page) => listModels({ page, page_size: 1000 }))
      .then(setModels)
      .catch((err) => message.error(getErrorMessage(err)));
  }, [message]);

  const reload = async () => {
    await loadOntologies();
  };

  const handleCreate = async (data: CreateOntologyPayload) => {
    setSaving(true);
    try {
      const created = await createOntology({ ...data });
      message.success("Онтология создана");
      setCreateOpen(false);
      navigate(`/ontologies/${created.id}`);
    } catch (err) {
      message.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async (values: Record<string, unknown>) => {
    if (!editingOntology) return;
    setSaving(true);
    try {
      await updateOntology(editingOntology.id, values);
      message.success("Онтология сохранена");
      setEditingOntology(null);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const handleImport = async (file: File, isPublic?: boolean) => {
    setImporting(true);
    try {
      const created = await importOntology(file, isPublic);
      message.success("Онтология импортирована");
      setImportOpen(false);
      navigate(`/ontologies/${created.id}`);
    } catch (err) {
      message.error(getErrorMessage(err));
    } finally {
      setImporting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteOntology(id);
      message.success("Онтология удалена");
      await reload();
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  const handleExport = async (record: Ontology) => {
    try {
      await downloadFile(`/api/ontologies/${record.id}/export/`, `${record.name}.yaml`);
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  const tablePagination: TableProps<Ontology>["pagination"] = {
    current: page,
    pageSize,
    total,
    showSizeChanger: true,
    pageSizeOptions: [20, 50, 100],
    showTotal: (value: number) => `Всего: ${value}`,
  };

  const handleTableChange: TableProps<Ontology>["onChange"] = (pagination) => {
    setPage(pagination.current ?? 1);
    setPageSize(pagination.pageSize ?? 20);
  };

  const columns: TableProps<Ontology>["columns"] = [
    {
      title: "Онтология",
      key: "name",
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <span>{record.label || record.name}</span>
          <Typography.Text type="secondary">{record.name}</Typography.Text>
        </Space>
      ),
    },
    { title: "Описание", dataIndex: "description", key: "description", render: (v: string | null) => v || "—" },
    {
      title: "Видимость",
      key: "visibility",
      render: (_, record) =>
        record.is_public ? <Tag color="green">Открытая</Tag> : <Tag>Личная</Tag>,
    },
    {
      title: "Действия",
      key: "actions",
      width: 320,
      render: (_, record) => (
        <Space wrap>
          <Button type="link" onClick={() => navigate(`/ontologies/${record.id}`)}>
            Открыть
          </Button>
          <Button type="link" icon={<DownloadOutlined />} onClick={() => void handleExport(record)}>
            Экспорт
          </Button>
          <Button type="link" onClick={() => setEditingOntology(record)}>
            Изменить
          </Button>
          <Popconfirm
            title="Удалить онтологию?"
            description="Будут удалены все вершины, связи и назначения."
            okText="Удалить"
            cancelText="Отмена"
            okButtonProps={{ danger: true }}
            onConfirm={() => void handleDelete(record.id)}
          >
            <Button type="link" danger>
              Удалить
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="page-container">
      <Card
        title="Онтологии"
        extra={
          <Space>
            <Input.Search
              allowClear
              placeholder="Поиск по онтологиям"
              onSearch={(value) => {
                setSearch(value.trim());
                setPage(1);
              }}
              style={{ width: 240 }}
            />
            <Button icon={<UploadOutlined />} onClick={() => setImportOpen(true)}>
              Импорт
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
              Создать онтологию
            </Button>
          </Space>
        }
      >
        <Tabs
          activeKey={activeTab}
          onChange={(key) => {
            setActiveTab(key as OntologyTab);
            setPage(1);
          }}
          items={[
            {
              key: "public",
              label: "Открытые",
              children: (
                <Table
                  rowKey="id"
                  loading={loading}
                  dataSource={activeTab === "public" ? ontologies : []}
                  columns={columns}
                  pagination={tablePagination}
                  onChange={handleTableChange}
                />
              ),
            },
            {
              key: "personal",
              label: "Личные",
              children:
                !hasToken ? (
                  <Typography.Text type="secondary">
                    Для просмотра личных онтологий требуется токен
                  </Typography.Text>
                ) : (
                  <Table
                    rowKey="id"
                    loading={loading}
                    dataSource={activeTab === "personal" ? ontologies : []}
                    columns={columns}
                    pagination={tablePagination}
                    onChange={handleTableChange}
                  />
                ),
            },
          ]}
        />
      </Card>

      <OntologyCreateModal
        open={createOpen}
        hasToken={hasToken}
        models={models}
        loading={saving}
        onCancel={() => setCreateOpen(false)}
        onSubmit={handleCreate}
      />
      <ResourceFormModal
        open={Boolean(editingOntology)}
        title="Изменить онтологию"
        fields={
          [
            { name: "name", label: "Имя (уникальный идентификатор)", type: "text", required: true },
            { name: "label", label: "Название", type: "text" },
            { name: "description", label: "Описание", type: "textarea" },
            {
              name: "imports",
              label: "Импортируемые модели онтологий",
              type: "multiselect",
              options: models.map((model) => ({
                value: model.id,
                label: model.label || model.name,
              })),
            },
          ] as ResourceField[]
        }
        initialValues={editingOntology as unknown as Record<string, unknown> | null}
        loading={saving}
        onCancel={() => setEditingOntology(null)}
        onSubmit={handleEdit}
      />
      <ImportModal
        open={importOpen}
        title="Импорт онтологии"
        loading={importing}
        withVisibility
        hasToken={hasToken}
        defaultPublic={!hasToken}
        onCancel={() => setImportOpen(false)}
        onImport={(file, isPublic) => handleImport(file, isPublic)}
      />
    </div>
  );
}

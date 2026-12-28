import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  Alert,
  App,
  Button,
  Card,
  Input,
  Popconfirm,
  Space,
  Table,
  Typography,
} from "antd";
import type { TableProps } from "antd";
import { DownloadOutlined, PlusOutlined, UploadOutlined } from "@ant-design/icons";
import { useSelector } from "react-redux";
import type { RootState } from "../redux/store";
import { fetchAllPages, fetchPageWithRecovery, getErrorMessage } from "../api/client";
import { downloadFile } from "../api/download";
import {
  createModel,
  deleteModel,
  importModel,
  listModels,
  updateModel,
} from "../api/models";
import ImportModal from "../components/ImportModal";
import ResourceFormModal from "../components/ResourceFormModal";
import type { ResourceField } from "../components/ResourceFormModal";
import type { OntologyModel } from "../types/api";
import { nameMap, namedOptions } from "../utils/format";

const CREATE_FIELDS: ResourceField[] = [
  { name: "name", label: "Имя (уникальный идентификатор)", type: "text", required: true },
  { name: "label", label: "Название", type: "text" },
  { name: "description", label: "Описание", type: "textarea" },
  { name: "imports", label: "Импортируемые модели", type: "multiselect" },
];

export default function ModelsPage() {
  const navigate = useNavigate();
  const { message } = App.useApp();
  const me = useSelector((state: RootState) => state.me.me);
  const isSuperuser = Boolean(me?.is_superuser);
  const [models, setModels] = useState<OntologyModel[]>([]);
  const [allModels, setAllModels] = useState<OntologyModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const requestRef = useRef(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingModel, setEditingModel] = useState<OntologyModel | null>(null);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);

  const load = useCallback(
    async (pageOverride?: number) => {
      const requestId = ++requestRef.current;
      const currentPage = pageOverride ?? page;
      setLoading(true);
      try {
        const { page: resolvedPage, data: response } = await fetchPageWithRecovery(
          (requestedPage) =>
            listModels({
              search: search || undefined,
              page: requestedPage,
              page_size: pageSize,
            }),
          currentPage,
          pageSize,
        );
        if (requestId !== requestRef.current) return;
        if (resolvedPage !== currentPage) setPage(resolvedPage);
        setModels(response.results);
        setTotal(response.count);
      } catch (err) {
        if (requestId === requestRef.current) message.error(getErrorMessage(err));
      } finally {
        if (requestId === requestRef.current) setLoading(false);
      }
    },
    [search, page, pageSize, message],
  );

  const loadAllModels = useCallback(async () => {
    try {
      setAllModels(await fetchAllPages((pageNumber) => listModels({ page: pageNumber, page_size: 1000 })));
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  }, [message]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAllModels();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadAllModels]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const createFields: ResourceField[] = CREATE_FIELDS.map((field) =>
    field.name === "imports"
      ? { ...field, options: namedOptions(allModels) }
      : field,
  );

  const handleCreate = async (values: Record<string, unknown>) => {
    setSaving(true);
    try {
      const created = await createModel(values);
      message.success("Модель онтологии создана");
      setCreateOpen(false);
      navigate(`/models/${created.id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async (values: Record<string, unknown>) => {
    if (!editingModel) return;
    setSaving(true);
    try {
      await updateModel(editingModel.id, values);
      message.success("Модель онтологии сохранена");
      setEditingModel(null);
      await load();
      await loadAllModels();
    } finally {
      setSaving(false);
    }
  };

  const handleImport = async (file: File) => {
    setImporting(true);
    try {
      const created = await importModel(file);
      message.success("Модель онтологии импортирована");
      setImportOpen(false);
      navigate(`/models/${created.id}`);
    } catch (err) {
      message.error(getErrorMessage(err));
    } finally {
      setImporting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteModel(id);
      message.success("Модель удалена");
      await load();
      await loadAllModels();
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  const handleExport = async (record: OntologyModel) => {
    try {
      await downloadFile(`/api/ontology-models/${record.id}/export/`, `${record.name}.yaml`);
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  const names = nameMap(allModels);
  const columns: TableProps<OntologyModel>["columns"] = [
    {
      title: "Модель",
      key: "name",
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <span>{record.label || record.name}</span>
          <Typography.Text type="secondary">{record.name}</Typography.Text>
        </Space>
      ),
    },
    { title: "Описание", dataIndex: "description", key: "description", render: (value: string | null) => value || "—" },
    {
      title: "Импорты",
      dataIndex: "imports",
      key: "imports",
      render: (ids: string[]) => (ids.length ? ids.map((id) => names[id] || id).join(", ") : "—"),
    },
    {
      title: "Действия",
      key: "actions",
      width: 320,
      render: (_, record) => (
        <Space wrap>
          <Button type="link" onClick={() => navigate(`/models/${record.id}`)}>
            Открыть
          </Button>
          <Button type="link" icon={<DownloadOutlined />} onClick={() => void handleExport(record)}>
            Экспорт
          </Button>
          {isSuperuser ? (
            <>
              <Button type="link" onClick={() => setEditingModel(record)}>
                Изменить
              </Button>
              <Popconfirm
                title="Удалить модель онтологии?"
              description="Связанные типы и свойства будут удалены."
              okText="Удалить"
              cancelText="Отмена"
              okButtonProps={{ danger: true }}
              onConfirm={() => void handleDelete(record.id)}
            >
                <Button type="link" danger>
                  Удалить
                </Button>
              </Popconfirm>
            </>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <div className="page-container">
      <Card
        title="Модели онтологий"
        extra={
          <Space>
            <Input.Search
              allowClear
              placeholder="Поиск по моделям"
              onSearch={(value) => {
                setSearch(value.trim());
                setPage(1);
              }}
              style={{ width: 240 }}
            />
            {isSuperuser ? (
              <>
                <Button icon={<UploadOutlined />} onClick={() => setImportOpen(true)}>
                  Импорт
                </Button>
                <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
                  Создать модель
                </Button>
              </>
            ) : null}
          </Space>
        }
      >
        {!isSuperuser ? (
          <Alert
            type="info"
            showIcon
            message="Изменение моделей онтологий доступно только суперпользователю. Чтение и экспорт доступны всем."
            style={{ marginBottom: 16 }}
          />
        ) : null}
        <Table
          rowKey="id"
          loading={loading}
          dataSource={models}
          columns={columns}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: [20, 50, 100],
            showTotal: (value: number) => `Всего: ${value}`,
          }}
          onChange={(pagination) => {
            setPage(pagination.current ?? 1);
            setPageSize(pagination.pageSize ?? 20);
          }}
        />
      </Card>

      <ResourceFormModal
        open={createOpen}
        title="Создать модель онтологии"
        fields={createFields}
        loading={saving}
        onCancel={() => setCreateOpen(false)}
        onSubmit={handleCreate}
      />
      <ResourceFormModal
        open={Boolean(editingModel)}
        title="Изменить модель онтологии"
        fields={CREATE_FIELDS.map((field) =>
          field.name === "imports"
            ? { ...field, options: namedOptions(allModels, editingModel?.id) }
            : field,
        )}
        initialValues={editingModel as unknown as Record<string, unknown> | null}
        loading={saving}
        onCancel={() => setEditingModel(null)}
        onSubmit={handleEdit}
      />
      <ImportModal
        open={importOpen}
        title="Импорт модели онтологии"
        loading={importing}
        onCancel={() => setImportOpen(false)}
        onImport={(file) => handleImport(file)}
      />
    </div>
  );
}

import { useState } from "react";
import { Alert, Modal, Radio, Upload } from "antd";
import { InboxOutlined } from "@ant-design/icons";

interface Props {
  open: boolean;
  title: string;
  loading?: boolean;
  withVisibility?: boolean;
  hasToken?: boolean;
  defaultPublic?: boolean;
  onCancel: () => void;
  onImport: (file: File, isPublic?: boolean) => Promise<void> | void;
}

function ImportModalContent({
  title,
  loading,
  withVisibility,
  hasToken,
  defaultPublic,
  onCancel,
  onImport,
}: Omit<Props, "open">) {
  const [file, setFile] = useState<File | null>(null);
  const [isPublic, setIsPublic] = useState<boolean>(defaultPublic ?? true);

  return (
    <Modal
      open
      title={title}
      okText="Импортировать"
      cancelText="Отмена"
      okButtonProps={{ disabled: !file }}
      confirmLoading={loading}
      onCancel={onCancel}
      onOk={() => {
        if (file) {
          void onImport(file, withVisibility ? isPublic : undefined);
        }
      }}
      destroyOnHidden
    >
      <Upload.Dragger
        accept=".yaml,.yml,.zip,.tar,.gz,.tgz,.bz2"
        maxCount={1}
        beforeUpload={(selected) => {
          setFile(selected);
          return false;
        }}
        onRemove={() => setFile(null)}
        fileList={file ? [{ uid: "1", name: file.name, status: "done" }] : []}
      >
        <p className="ant-upload-drag-icon">
          <InboxOutlined />
        </p>
        <p className="ant-upload-text">Выберите YAML или архив (zip/tar)</p>
      </Upload.Dragger>
      {withVisibility ? (
        <div style={{ marginTop: 16 }}>
          <Radio.Group value={isPublic} onChange={(event) => setIsPublic(event.target.value)}>
            <Radio value={true}>Открытая</Radio>
            <Radio value={false} disabled={!hasToken}>
              Личная
            </Radio>
          </Radio.Group>
          {!hasToken ? (
            <Alert
              style={{ marginTop: 8 }}
              type="info"
              showIcon
              message="Без токена доступен только импорт открытой онтологии"
            />
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}

export default function ImportModal({ open, ...props }: Props) {
  if (!open) return null;
  return <ImportModalContent {...props} />;
}

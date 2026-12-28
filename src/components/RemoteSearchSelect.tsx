import { useEffect, useRef, useState } from "react";
import { App, Select } from "antd";
import { getErrorMessage } from "../api/client";

export interface RemoteSearchOption {
  value: string;
  label: string;
}

interface Props {
  remoteSearch: (search: string) => Promise<RemoteSearchOption[]>;
  initialOptions?: RemoteSearchOption[];
  value?: string;
  onChange?: (value: string | undefined) => void;
  placeholder?: string;
  allowClear?: boolean;
  disabled?: boolean;
}

export default function RemoteSearchSelect({
  remoteSearch,
  initialOptions = [],
  value,
  onChange,
  placeholder,
  allowClear,
  disabled,
}: Props) {
  const { message } = App.useApp();
  const [fetched, setFetched] = useState<RemoteSearchOption[]>([]);
  const [selected, setSelected] = useState<RemoteSearchOption | undefined>();
  const [loading, setLoading] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);
  const requestRef = useRef(0);

  const initialSignature = initialOptions.map((item) => `${item.value}:${item.label}`).join("|");
  const initialSignatureRef = useRef(initialSignature);

  useEffect(() => {
    if (initialSignatureRef.current === initialSignature) return;
    initialSignatureRef.current = initialSignature;
    requestRef.current += 1;
    window.clearTimeout(timerRef.current);
    setFetched([]);
    setSelected(undefined);
    setLoading(false);
  }, [initialSignature]);

  useEffect(() => {
    return () => {
      requestRef.current += 1;
      window.clearTimeout(timerRef.current);
    };
  }, []);

  const merged = new Map<string, RemoteSearchOption>();
  [...initialOptions, ...fetched, ...(selected ? [selected] : [])].forEach((option) => {
    if (!merged.has(option.value)) merged.set(option.value, option);
  });
  const options = Array.from(merged.values());

  const handleSearch = (text: string) => {
    const requestId = ++requestRef.current;
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(async () => {
      setLoading(true);
      try {
        const results = await remoteSearch(text.trim());
        if (requestId === requestRef.current) setFetched(results);
      } catch (err) {
        if (requestId === requestRef.current) message.error(getErrorMessage(err));
      } finally {
        if (requestId === requestRef.current) setLoading(false);
      }
    }, 300);
  };

  const handleChange = (next: string | undefined) => {
    const option = options.find((item) => item.value === next);
    setSelected(option);
    onChange?.(next);
  };

  return (
    <Select
      showSearch
      filterOption={false}
      value={value}
      options={options}
      placeholder={placeholder}
      allowClear={allowClear}
      disabled={disabled}
      loading={loading}
      onSearch={handleSearch}
      onChange={handleChange}
      style={{ width: "100%" }}
    />
  );
}

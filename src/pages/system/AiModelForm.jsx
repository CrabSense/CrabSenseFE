// 2026-12-01 13:57 (+07): đăng ký phiên bản model bằng cách chọn file; tên file và SHA-256 tự điền.
import { useRef, useState } from "react";
import PropTypes from "prop-types";

// Giống luật của máy chủ cho tên file model.
export const MODEL_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}\.pt$/;

export default function AiModelForm({ busy, hash, onRegister }) {
  const [version, setVersion] = useState("");
  const [model, setModel] = useState(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const input = useRef(null);
  const latest = useRef(0);

  const pick = async event => {
    const file = event.target.files?.[0];
    const turn = ++latest.current;
    setModel(null);
    setError("");
    setReading(false);
    if (!file) return;
    if (!MODEL_NAME.test(file.name)) {
      setError("Tên file phải kết thúc bằng .pt và chỉ gồm chữ không dấu, số, dấu chấm, gạch ngang, gạch dưới. Đổi tên file rồi chọn lại.");
      return;
    }
    setReading(true);
    try {
      const sha256 = await hash(file);
      if (turn === latest.current) setModel({ artifactName: file.name, sha256 });
    } catch {
      if (turn === latest.current) setError("Không đọc được file. Chọn lại.");
    } finally {
      if (turn === latest.current) setReading(false);
    }
  };

  const submit = async event => {
    event.preventDefault();
    if (!model || !version.trim()) return;
    try {
      await onRegister({ version: version.trim(), ...model });
      setVersion("");
      setModel(null);
      if (input.current) input.current.value = "";
    } catch {
      // Trang đã hiện lỗi của máy chủ.
    }
  };

  return (
    <>
      <form className="ai-inline-form" onSubmit={submit}>
        <label>Phiên bản<input required maxLength={80} value={version} onChange={e => setVersion(e.target.value)} placeholder="v1.0.0" /></label>
        <label>File model (.pt)<input ref={input} type="file" accept=".pt" onChange={pick} /></label>
        <button className="ai-button primary" type="submit" disabled={busy || !model || !version.trim()}>Đăng ký</button>
      </form>
      {reading && <p className="ai-hint" role="status">Đang tính SHA-256 của file…</p>}
      {model && <p className="ai-hint" role="status">{model.artifactName} · SHA-256: <span className="ai-code">{model.sha256}</span></p>}
      {error && <p className="ai-error" role="alert">{error}</p>}
    </>
  );
}

AiModelForm.propTypes = {
  busy: PropTypes.bool.isRequired,
  hash: PropTypes.func.isRequired,
  onRegister: PropTypes.func.isRequired,
};

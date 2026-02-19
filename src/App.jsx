import { useState, useEffect, useRef } from "react";

const STORAGE_KEY = "docshare-files";

function formatSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function timeAgo(ts) {
  const diff = (Date.now() - ts) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return Math.floor(diff / 60) + "m ago";
  if (diff < 86400) return Math.floor(diff / 3600) + "h ago";
  return Math.floor(diff / 86400) + "d ago";
}

function FileIcon({ type }) {
  const ext = type?.split("/")[1]?.toUpperCase() || "FILE";
  const colors = {
    pdf: "#e74c3c",
    png: "#27ae60",
    jpeg: "#27ae60",
    jpg: "#27ae60",
    gif: "#27ae60",
    webp: "#27ae60",
    "vnd.openxmlformats-officedocument.wordprocessingml.document": "#2980b9",
    msword: "#2980b9",
    plain: "#7f8c8d",
    "vnd.openxmlformats-officedocument.spreadsheetml.sheet": "#16a085",
  };
  const color = colors[ext.toLowerCase()] || colors[type?.split("/")[1]] || "#8e44ad";
  const label = ext.length > 4 ? "DOC" : ext;
  return (
    <div style={{
      width: 48, height: 56, background: color, borderRadius: "4px 12px 4px 4px",
      display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
      position: "relative", boxShadow: "0 2px 8px rgba(0,0,0,0.15)"
    }}>
      <div style={{
        position: "absolute", top: 0, right: 0, width: 14, height: 14,
        background: "rgba(255,255,255,0.3)", borderRadius: "0 12px 0 8px"
      }} />
      <span style={{ color: "#fff", fontSize: 10, fontWeight: 800, fontFamily: "monospace", letterSpacing: 0.5 }}>{label}</span>
    </div>
  );
}

export default function App() {
  const [docs, setDocs] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [preview, setPreview] = useState(null);
  const fileRef = useRef();

  useEffect(() => {
    async function loadDocs() {
      try {
        const result = await window.storage.get(STORAGE_KEY, true);
        if (result?.value) setDocs(JSON.parse(result.value));
      } catch {
        setDocs([]);
      }
      setLoading(false);
    }
    loadDocs();
  }, []);

  async function saveDocs(updated) {
    setDocs(updated);
    try {
      await window.storage.set(STORAGE_KEY, JSON.stringify(updated), true);
    } catch (e) {
      showToast("Failed to save — storage error", true);
    }
  }

  function showToast(msg, error = false) {
    setToast({ msg, error });
    setTimeout(() => setToast(null), 3000);
  }

  async function handleFiles(files) {
    const newDocs = [];
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        showToast(`${file.name} is too large (max 5MB)`, true);
        continue;
      }
      const data = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result);
        r.onerror = rej;
        r.readAsDataURL(file);
      });
      newDocs.push({
        id: Date.now() + Math.random(),
        name: file.name,
        type: file.type,
        size: file.size,
        data,
        ts: Date.now(),
      });
    }
    if (newDocs.length) {
      const updated = [...newDocs, ...docs];
      await saveDocs(updated);
      showToast(`${newDocs.length} file${newDocs.length > 1 ? "s" : ""} uploaded!`);
    }
  }

  async function deleteDoc(id) {
    const updated = docs.filter(d => d.id !== id);
    await saveDocs(updated);
    showToast("File removed");
  }

  function downloadDoc(doc) {
    const a = document.createElement("a");
    a.href = doc.data;
    a.download = doc.name;
    a.click();
  }

  const onDrop = e => {
    e.preventDefault();
    setDragging(false);
    handleFiles([...e.dataTransfer.files]);
  };

  const isImage = d => d.type?.startsWith("image/");

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0a0a0f",
      fontFamily: "'DM Sans', sans-serif",
      color: "#e8e8f0",
      padding: "0 0 60px",
    }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;700&family=Syne:wght@700;800&display=swap" rel="stylesheet" />

      <style>{`
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #111; }
        ::-webkit-scrollbar-thumb { background: #333; border-radius: 4px; }
        .doc-card { transition: transform 0.2s, box-shadow 0.2s; }
        .doc-card:hover { transform: translateY(-2px); box-shadow: 0 12px 40px rgba(0,0,0,0.4)!important; }
        .btn-ghost { background: transparent; border: 1px solid rgba(255,255,255,0.1); color: #aaa; 
          padding: 6px 12px; border-radius: 8px; cursor: pointer; font-size: 12px; font-family: inherit;
          transition: all 0.15s; }
        .btn-ghost:hover { background: rgba(255,255,255,0.06); color: #fff; }
        .btn-del:hover { border-color: #e74c3c55; color: #e74c3c!important; background: #e74c3c11!important; }
        .preview-overlay { animation: fadeIn 0.2s; }
        @keyframes fadeIn { from { opacity:0 } to { opacity:1 } }
        @keyframes slideUp { from { transform:translateY(20px); opacity:0 } to { transform:translateY(0); opacity:1 } }
        .toast { animation: slideUp 0.3s; }
      `}</style>

      {/* Header */}
      <div style={{
        borderBottom: "1px solid #1a1a2e",
        padding: "20px 40px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        background: "#0a0a0f",
        position: "sticky", top: 0, zIndex: 10,
        backdropFilter: "blur(12px)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 36, height: 36, background: "linear-gradient(135deg, #6c63ff, #a78bfa)",
            borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <svg width="18" height="18" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
              <path d="M4 2h8l4 4v12H4V2z"/>
              <path d="M12 2v4h4"/>
              <path d="M8 10h6M8 13h4"/>
            </svg>
          </div>
          <span style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 20, letterSpacing: -0.5 }}>
            DocShare
          </span>
        </div>
        <div style={{ fontSize: 13, color: "#555", display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#22c55e", boxShadow: "0 0 6px #22c55e" }} />
          {docs.length} files shared publicly
        </div>
      </div>

      <div style={{ maxWidth: 860, margin: "0 auto", padding: "40px 24px 0" }}>

        {/* Upload Zone */}
        <div
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current.click()}
          style={{
            border: `2px dashed ${dragging ? "#6c63ff" : "#2a2a3e"}`,
            borderRadius: 20,
            padding: "52px 24px",
            textAlign: "center",
            cursor: "pointer",
            background: dragging ? "rgba(108,99,255,0.06)" : "rgba(255,255,255,0.02)",
            transition: "all 0.2s",
            marginBottom: 40,
          }}
        >
          <input ref={fileRef} type="file" multiple style={{ display: "none" }}
            onChange={e => handleFiles([...e.target.files])} />
          <div style={{
            width: 64, height: 64, borderRadius: 18,
            background: "linear-gradient(135deg, #6c63ff22, #a78bfa22)",
            border: "1px solid #6c63ff44",
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 20px",
          }}>
            <svg width="28" height="28" fill="none" stroke="#a78bfa" strokeWidth="2" strokeLinecap="round">
              <path d="M14 20V8M8 14l6-6 6 6"/>
              <path d="M4 24h20"/>
            </svg>
          </div>
          <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 18, marginBottom: 8, color: "#e8e8f0" }}>
            {dragging ? "Drop to upload" : "Drag files here"}
          </div>
          <div style={{ fontSize: 13, color: "#555" }}>
            or click to browse · max 5MB per file · visible to everyone
          </div>
        </div>

        {/* Files Grid */}
        {loading ? (
          <div style={{ textAlign: "center", color: "#444", padding: 60 }}>Loading shared files…</div>
        ) : docs.length === 0 ? (
          <div style={{ textAlign: "center", color: "#333", padding: 60 }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>📂</div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 18 }}>No files yet</div>
            <div style={{ fontSize: 13, marginTop: 6 }}>Be the first to share a document</div>
          </div>
        ) : (
          <>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 2, color: "#444", textTransform: "uppercase", marginBottom: 16 }}>
              Shared Files
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {docs.map(doc => (
                <div key={doc.id} className="doc-card" style={{
                  background: "#111118",
                  border: "1px solid #1e1e2e",
                  borderRadius: 14,
                  padding: "16px 20px",
                  display: "flex", alignItems: "center", gap: 16,
                  boxShadow: "0 4px 20px rgba(0,0,0,0.25)",
                }}>
                  {/* Icon / Thumb */}
                  <div onClick={() => isImage(doc) && setPreview(doc)} style={{ cursor: isImage(doc) ? "zoom-in" : "default" }}>
                    {isImage(doc) ? (
                      <img src={doc.data} alt={doc.name} style={{
                        width: 48, height: 56, objectFit: "cover", borderRadius: 8, flexShrink: 0
                      }} />
                    ) : <FileIcon type={doc.type} />}
                  </div>

                  {/* Info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {doc.name}
                    </div>
                    <div style={{ fontSize: 12, color: "#555", marginTop: 3 }}>
                      {formatSize(doc.size)} · {timeAgo(doc.ts)}
                    </div>
                  </div>

                  {/* Actions */}
                  <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                    <button className="btn-ghost" onClick={() => downloadDoc(doc)}>
                      ↓ Download
                    </button>
                    <button className="btn-ghost btn-del" onClick={() => deleteDoc(doc.id)} style={{ color: "#555" }}>
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Image Preview Modal */}
      {preview && (
        <div className="preview-overlay" onClick={() => setPreview(null)} style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)",
          display: "flex", alignItems: "center", justifyContent: "center",
          zIndex: 100, cursor: "zoom-out", padding: 24,
        }}>
          <img src={preview.data} alt={preview.name} style={{
            maxWidth: "90vw", maxHeight: "85vh", borderRadius: 12,
            boxShadow: "0 24px 80px rgba(0,0,0,0.8)",
          }} />
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="toast" style={{
          position: "fixed", bottom: 32, left: "50%", transform: "translateX(-50%)",
          background: toast.error ? "#3d1515" : "#151d2e",
          border: `1px solid ${toast.error ? "#e74c3c44" : "#6c63ff44"}`,
          color: toast.error ? "#e74c3c" : "#a78bfa",
          padding: "12px 24px", borderRadius: 12,
          fontSize: 13, fontWeight: 500,
          boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
          zIndex: 200, whiteSpace: "nowrap",
        }}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}

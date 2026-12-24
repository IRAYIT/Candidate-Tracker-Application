import { useState } from "react";

const MAX_BYTES = 5 * 1024 * 1024;

const read = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve({ name: file.name, size: file.size, data: r.result.split(",")[1] });
  r.onerror = reject;
  r.readAsDataURL(file);
});

// files are emailed to the guests when the event is saved; they are not stored
export default function AttachmentInput({ files, onChange }) {
  const [error, setError] = useState("");

  const pick = async (e) => {
    const picked = [...e.target.files];
    e.target.value = "";
    const total = [...files, ...picked].reduce((n, f) => n + f.size, 0);
    if (files.length + picked.length > 5 || total > MAX_BYTES) {
      setError("Up to 5 files, 5 MB in total.");
      return;
    }
    setError("");
    try {
      onChange([...files, ...(await Promise.all(picked.map(read)))]);
    } catch {
      setError("Could not read the file.");
    }
  };

  return (
    <div className="text-sm">
      <label className="inline-block cursor-pointer text-blue-600 hover:underline">
        Attach files
        <input type="file" multiple className="hidden" onChange={pick} />
      </label>
      {error && <p className="text-xs text-red-600" role="alert">{error}</p>}
      {files.map((f, i) => (
        <div key={`${f.name}-${i}`} className="flex items-center gap-2 text-xs text-gray-700">
          <span className="truncate">{f.name}</span>
          <button type="button" aria-label={`Remove ${f.name}`} className="cursor-pointer"
            onClick={() => onChange(files.filter((_, x) => x !== i))}>×</button>
        </div>
      ))}
    </div>
  );
}

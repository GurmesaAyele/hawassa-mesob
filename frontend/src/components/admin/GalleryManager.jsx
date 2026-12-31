import { useCallback, useEffect, useState } from "react";
import { adminApi } from "../../services/adminApi";
import { Button, FIELD_CLASS, Field, EmptyState } from "./AdminFields";
import { SkeletonTable } from "./AdminSkeleton";
import ConfirmationDialog from "./ConfirmationDialog";

const GALLERY_CATEGORIES = [
  { id: "center", label: "MESOB Center" },
  { id: "services", label: "Public Services" },
  { id: "facilities", label: "Facilities & Hall" },
  { id: "events", label: "Events & Visits" },
  { id: "leadership", label: "Leadership & Team" },
];

const EMPTY_FORM = {
  title: { en: "", am: "", sid: "" },
  caption: { en: "", am: "", sid: "" },
  imageUrl: "",
  category: "center",
  displayOrder: 0,
  isActive: true,
};

function toLocalized(val) {
  if (!val) return { en: "", am: "", sid: "" };
  if (typeof val === "string") return { en: val, am: val, sid: val };
  return { en: val.en || "", am: val.am || "", sid: val.sid || "" };
}

export default function GalleryManager({ readOnly = false }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await adminApi.gallery();
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Failed to load gallery items.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGallery();
  }, [loadGallery]);

  const openAdd = () => {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setSelectedFile(null);
    setPreviewUrl("");
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setForm({
      title: toLocalized(item.translations?.title || item.title),
      caption: toLocalized(item.translations?.caption || item.caption),
      imageUrl: item.imageUrl || "",
      category: item.category || "center",
      displayOrder: item.displayOrder ?? 0,
      isActive: item.isActive !== false,
    });
    setSelectedFile(null);
    setPreviewUrl(item.imageUrl || "");
    setFormOpen(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");

    if (!selectedFile && !form.imageUrl.trim()) {
      setError("Upload an image file or provide an image URL.");
      return;
    }

    setSaving(true);
    try {
      let payload;
      if (selectedFile) {
        payload = new FormData();
        payload.append("image", selectedFile);
        payload.append("title", JSON.stringify(form.title));
        payload.append("caption", JSON.stringify(form.caption));
        payload.append("category", form.category);
        payload.append("displayOrder", String(Number(form.displayOrder || 0)));
        payload.append("isActive", String(form.isActive));
      } else {
        payload = {
          imageUrl: form.imageUrl.trim(),
          title: form.title,
          caption: form.caption,
          category: form.category,
          displayOrder: Number(form.displayOrder || 0),
          isActive: form.isActive,
        };
      }

      if (editingItem) {
        await adminApi.updateGallery(editingItem.id, payload);
        setNotice("Gallery photo updated.");
      } else {
        await adminApi.createGallery(payload);
        setNotice("Gallery photo added to About page.");
      }

      setFormOpen(false);
      setEditingItem(null);
      setSelectedFile(null);
      setPreviewUrl("");
      await loadGallery();
    } catch (err) {
      setError(err.message || "Failed to save gallery image.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setSaving(true);
    setError("");
    try {
      await adminApi.deleteGallery(pendingDelete.id);
      setPendingDelete(null);
      setNotice("Gallery photo deleted.");
      await loadGallery();
    } catch (err) {
      setError(err.message || "Failed to delete gallery photo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#294491]">About Us Media</p>
          <h2 className="text-lg font-bold text-stone-900">About Page Gallery ({items.length})</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Photos added here appear in the Gallery section on the About Hawassa MESOB page.
          </p>
        </div>
        {!readOnly && (
          <Button onClick={openAdd}>+ Add Gallery Photo</Button>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      )}

      {formOpen && !readOnly && (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-stone-900">
              {editingItem ? "Edit Gallery Photo" : "Add Gallery Photo"}
            </h3>
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Upload Photo (JPG, PNG, WebP up to 5MB)">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="block w-full text-xs text-stone-700 file:mr-3 file:rounded-lg file:border-0 file:bg-[#294491] file:px-3 file:py-2 file:text-xs file:font-bold file:text-white hover:file:bg-[#1c3270]"
              />
            </Field>
            <Field label="Or Image URL (https://... or /...)">
              <input
                type="text"
                value={form.imageUrl}
                onChange={(e) => {
                  setForm((f) => ({ ...f, imageUrl: e.target.value }));
                  if (!selectedFile) setPreviewUrl(e.target.value);
                }}
                placeholder="https://res.cloudinary.com/.../photo.jpg"
                className={FIELD_CLASS}
              />
            </Field>
          </div>

          {previewUrl && (
            <div className="w-full max-w-xs overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
              <img src={previewUrl} alt="Gallery preview" className="h-40 w-full object-cover" />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Title (English)">
              <input
                type="text"
                value={form.title.en}
                onChange={(e) => setForm((f) => ({ ...f, title: { ...f.title, en: e.target.value } }))}
                placeholder="Main Service Hall"
                className={FIELD_CLASS}
              />
            </Field>
            <Field label="Title (Amharic)">
              <input
                type="text"
                value={form.title.am}
                onChange={(e) => setForm((f) => ({ ...f, title: { ...f.title, am: e.target.value } }))}
                placeholder="ዋና የአገልግሎት አዳራሽ"
                className={FIELD_CLASS}
              />
            </Field>
            <Field label="Title (Sidama)">
              <input
                type="text"
                value={form.title.sid}
                onChange={(e) => setForm((f) => ({ ...f, title: { ...f.title, sid: e.target.value } }))}
                placeholder="Umi Owaante Addaraashe"
                className={FIELD_CLASS}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Caption (English)">
              <input
                type="text"
                value={form.caption.en}
                onChange={(e) => setForm((f) => ({ ...f, caption: { ...f.caption, en: e.target.value } }))}
                placeholder="Short description..."
                className={FIELD_CLASS}
              />
            </Field>
            <Field label="Caption (Amharic)">
              <input
                type="text"
                value={form.caption.am}
                onChange={(e) => setForm((f) => ({ ...f, caption: { ...f.caption, am: e.target.value } }))}
                placeholder="አጭር መግለጫ..."
                className={FIELD_CLASS}
              />
            </Field>
            <Field label="Caption (Sidama)">
              <input
                type="text"
                value={form.caption.sid}
                onChange={(e) => setForm((f) => ({ ...f, caption: { ...f.caption, sid: e.target.value } }))}
                placeholder="Harancho xawishsha..."
                className={FIELD_CLASS}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Category">
              <select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className={FIELD_CLASS}
              >
                {GALLERY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Display Order">
              <input
                type="number"
                value={form.displayOrder}
                onChange={(e) => setForm((f) => ({ ...f, displayOrder: e.target.value }))}
                className={FIELD_CLASS}
              />
            </Field>
            <Field label="Visibility">
              <select
                value={form.isActive ? "true" : "false"}
                onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.value === "true" }))}
                className={FIELD_CLASS}
              >
                <option value="true">Published on About Page</option>
                <option value="false">Hidden</option>
              </select>
            </Field>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingItem ? "Update Photo" : "Add to Gallery"}
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <SkeletonTable rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No gallery photos yet"
          description="Upload photos of Hawassa MESOB Center to showcase them on the About Us page."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => {
            const titleText =
              typeof item.title === "object"
                ? item.title.en || item.title.am || item.title.sid || "Gallery Photo"
                : item.title || "Gallery Photo";
            return (
              <div key={item.id} className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-xs flex flex-col">
                <div className="relative h-44 bg-stone-100">
                  <img src={item.imageUrl} alt={titleText} className="h-full w-full object-cover" />
                  <span className={`absolute top-2.5 right-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    item.isActive !== false ? "bg-emerald-600 text-white" : "bg-stone-700 text-white"
                  }`}>
                    {item.isActive !== false ? "Published" : "Hidden"}
                  </span>
                </div>
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#294491]">
                      {item.category || "center"}
                    </p>
                    <p className="text-sm font-bold text-stone-900 truncate">{titleText}</p>
                  </div>
                  {!readOnly && (
                    <div className="flex items-center gap-2 pt-2 border-t border-stone-100">
                      <Button variant="secondary" onClick={() => openEdit(item)}>Edit</Button>
                      <Button variant="danger" onClick={() => setPendingDelete(item)}>Delete</Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(pendingDelete)}
        title="Delete gallery photo?"
        message="This photo will be permanently removed from the About page gallery."
        confirmLabel="Delete photo"
        busy={saving}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </section>
  );
}

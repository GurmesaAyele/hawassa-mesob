import { useCallback, useEffect, useState } from "react";
import { adminApi } from "../../services/adminApi";
import { Button, FIELD_CLASS, Field, EmptyState } from "./AdminFields";
import { SkeletonTable } from "./AdminSkeleton";
import ConfirmationDialog from "./ConfirmationDialog";

export default function GalleryManager({ readOnly = false }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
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
      setError(err.message || "Failed to load gallery photos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGallery();
  }, [loadGallery]);

  const openAdd = () => {
    setImageUrl("");
    setSelectedFile(null);
    setPreviewUrl("");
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

    if (!selectedFile && !imageUrl.trim()) {
      setError("Select an image file or enter an image URL.");
      return;
    }

    setSaving(true);
    try {
      let payload;
      if (selectedFile) {
        payload = new FormData();
        payload.append("image", selectedFile);
      } else {
        payload = { imageUrl: imageUrl.trim() };
      }

      await adminApi.createGallery(payload);
      setNotice("Photo added to Gallery page.");
      setFormOpen(false);
      setImageUrl("");
      setSelectedFile(null);
      setPreviewUrl("");
      await loadGallery();
    } catch (err) {
      setError(err.message || "Failed to add gallery photo.");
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
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#294491]">Gallery Media</p>
          <h2 className="text-lg font-bold text-stone-900">Center Gallery Photos ({items.length})</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Select images from your device or paste an image URL from the internet. No description required.
          </p>
        </div>
        {!readOnly && <Button onClick={openAdd}>+ Add Photo</Button>}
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
            <h3 className="text-base font-bold text-stone-900">Add Photo</h3>
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Select Image File (JPG, PNG, WebP)">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="block w-full text-xs text-stone-700 file:mr-3 file:rounded-lg file:border-0 file:bg-[#294491] file:px-3 file:py-2 file:text-xs file:font-bold file:text-white hover:file:bg-[#1c3270]"
              />
            </Field>
            <Field label="Or Image URL from Internet">
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  if (!selectedFile) setPreviewUrl(e.target.value);
                }}
                placeholder="https://example.com/photo.jpg"
                className={FIELD_CLASS}
              />
            </Field>
          </div>

          {previewUrl && (
            <div className="w-full max-w-xs overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
              <img src={previewUrl} alt="Preview" className="h-44 w-full object-cover" />
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? "Uploading..." : "Save Photo"}
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <SkeletonTable rows={3} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No gallery photos yet"
          description="Upload images from files or paste image URLs from the internet."
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((item) => (
            <div key={item.id} className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-xs flex flex-col">
              <div className="relative h-44 bg-stone-100">
                <img src={item.imageUrl} alt="Gallery" className="h-full w-full object-cover" />
              </div>
              {!readOnly && (
                <div className="p-2.5 flex justify-end border-t border-stone-100">
                  <Button variant="danger" onClick={() => setPendingDelete(item)}>
                    Delete
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(pendingDelete)}
        title="Delete photo?"
        message="This photo will be removed from the Gallery page."
        confirmLabel="Delete"
        busy={saving}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </section>
  );
}

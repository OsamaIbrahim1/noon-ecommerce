import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { adminApi, errorMessage } from "./adminApi";
import { useCatalog } from "./useCatalog";

function ImageForm({ title, children, onSubmit, submitLabel }) {
  const [busy, setBusy] = useState(false);

  async function handle(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    try {
      await onSubmit(new FormData(form));
      toast.success(`${title} created`);
      form.reset();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handle} className="card mb-4">
      <div className="card-body">
        <h5 className="card-title">{title}</h5>
        {children}
        <input className="form-control mb-3" name="name" placeholder="Name" required />
        <input className="form-control mb-3" type="file" name="image" accept="image/*" required />
        <button className="btn btn-dark" disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

const Select = ({ name, value, onChange, options, placeholder }) => (
  <select className="form-select mb-3" name={name} value={value} onChange={onChange} required>
    <option value="">{placeholder}</option>
    {options.map((o) => (
      <option key={o._id} value={o._id}>
        {o.name}
      </option>
    ))}
  </select>
);

// Thumbnail with a "change image" button; `path` is the PUT endpoint that replaces the image.
function Thumb({ image, path, size = 36, onDone }) {
  const [busy, setBusy] = useState(false);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const data = new FormData();
    data.append("image", file);
    setBusy(true);
    try {
      await adminApi.put(path, data);
      toast.success("Image updated");
      onDone();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <label className="d-inline-block position-relative me-2 mb-0 align-middle" style={{ cursor: busy ? "wait" : "pointer" }} title="Change image">
      <img
        src={image?.secure_url}
        alt=""
        width={size}
        height={size}
        style={{ objectFit: "cover", borderRadius: 6, opacity: busy ? 0.4 : 1 }}
      />
      <span
        className="position-absolute bottom-0 end-0 bg-dark text-white rounded-circle d-flex align-items-center justify-content-center"
        style={{ width: 16, height: 16, fontSize: 9 }}
      >
        <i className="fa-solid fa-pen"></i>
      </span>
      <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden disabled={busy} onChange={pick} />
    </label>
  );
}

// Click the pencil, type the new name, Enter to save, Escape to cancel.
function EditableName({ name, path, onDone, className = "" }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);

  async function save() {
    const next = value.trim();
    if (!next || next === name) return setEditing(false);
    setBusy(true);
    try {
      await adminApi.patch(path, { name: next });
      toast.success("Renamed");
      setEditing(false);
      onDone();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <span className={className}>
        {name}
        <button type="button" className="btn btn-sm btn-link text-muted py-0 px-1 ms-1" aria-label={`Rename ${name}`} onClick={() => { setValue(name); setEditing(true); }}>
          <i className="fa-solid fa-pen-to-square"></i>
        </button>
      </span>
    );
  }
  return (
    <span className="d-inline-flex gap-1 align-middle">
      <input
        className="form-control form-control-sm"
        style={{ width: 180 }}
        value={value}
        autoFocus
        disabled={busy}
        aria-label="New name"
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") save(); if (e.key === "Escape") setEditing(false); }}
      />
      <button type="button" className="btn btn-sm btn-dark" disabled={busy} onClick={save}>Save</button>
      <button type="button" className="btn btn-sm btn-outline-secondary" disabled={busy} onClick={() => setEditing(false)}>Cancel</button>
    </span>
  );
}

function Tree({ version, onChanged }) {
  const [tree, setTree] = useState([]);

  const load = useCallback(() => {
    adminApi
      .get("/category/getAllCategoryWithSubCategoryWithBrand")
      .then(({ data }) => setTree(data.data || []))
      .catch(() => setTree([]));
  }, []);

  useEffect(load, [load, version]);

  async function remove(label, request) {
    if (!window.confirm(`Delete ${label}? Everything inside it is deleted too.`)) return;
    try {
      await request();
      toast.success("Deleted");
      load();
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const Del = ({ onClick }) => (
    <button type="button" className="btn btn-sm btn-outline-danger py-0 px-2 ms-2" onClick={onClick} aria-label="Delete">
      <i className="fa-regular fa-trash-can"></i>
    </button>
  );

  if (tree.length === 0) return <div className="text-muted">Nothing here yet. Create a category first.</div>;

  return (
    <div className="card">
      <div className="card-body">
        <h2 className="h6 fw-bold mb-1">Existing catalog</h2>
        <p className="text-muted small mb-3">Click an image to replace it, or the pencil next to a name to rename it.</p>
        {tree.map((c) => (
          <div key={c._id} className="mb-3">
            <div className="fw-bold">
              <Thumb image={c.Image} path={`/category/updateImage/${c._id}`} size={44} onDone={load} />
              <EditableName name={c.name} path={`/category/rename/${c._id}`} onDone={() => { load(); onChanged(); }} />
              <Del onClick={() => remove(`category "${c.name}"`, () => adminApi.delete(`/category/deleteCategory/${c._id}`))} />
            </div>
            {(c.subCategories || []).map((sc) => (
              <div key={sc._id} className="ms-4 mt-1">
                <Thumb image={sc.Image} path={`/subCategory/updateImage/${sc._id}`} onDone={load} />
                <EditableName name={sc.name} path={`/subCategory/rename/${sc._id}`} onDone={() => { load(); onChanged(); }} />
                <Del onClick={() => remove(`sub-category "${sc.name}"`, () => adminApi.delete("/subCategory/deleteSubCategory", { subCategoryId: sc._id }))} />
                <div className="ms-4 small text-muted">
                  {(sc.Brands || []).map((b) => (
                    <span key={b._id} className="d-inline-block me-3 mt-1">
                      <Thumb image={b.Image} path={`/brand/updateImage/${b._id}`} size={28} onDone={load} />
                      <EditableName name={b.name} path={`/brand/rename/${b._id}`} onDone={load} />
                      <Del onClick={() => remove(`brand "${b.name}"`, () => adminApi.delete(`/brand/deleteBrand/${b._id}`))} />
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Catalog() {
  const { categories, subCategories, pickCategory, pickSubCategory, reload } = useCatalog();
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);
  const [category, setCategory] = useState("");
  const [subCategory, setSubCategory] = useState("");

  const chooseCategory = (e) => {
    setCategory(e.target.value);
    setSubCategory("");
    pickCategory(e.target.value);
  };

  return (
    <>
      <h1 className="h3 fw-bolder mb-4">Catalog</h1>
      <div className="row">
        <div className="col-lg-4">
          <ImageForm
            title="Category"
            submitLabel="Create category"
            onSubmit={async (data) => {
              await adminApi.post("/category/addCategory", data);
              reload();
              refresh();
            }}
          />
        </div>

        <div className="col-lg-4">
          <ImageForm
            title="Sub-category"
            submitLabel="Create sub-category"
            onSubmit={(data) => {
              const categoryId = data.get("categoryId");
              data.delete("categoryId"); // goes in the URL; the API rejects unknown body fields
              return adminApi.post(`/subCategory/addSubCategory/${categoryId}`, data).then((r) => {
                refresh();
                return r;
              });
            }}
          >
            <Select name="categoryId" value={category} onChange={chooseCategory} options={categories} placeholder="Category…" />
          </ImageForm>
        </div>

        <div className="col-lg-4">
          <ImageForm
            title="Brand"
            submitLabel="Create brand"
            onSubmit={(data) => {
              const params = { categoryId: data.get("categoryId"), subCategoryId: data.get("subCategoryId") };
              data.delete("categoryId"); // these two belong in the query string, not the body
              data.delete("subCategoryId");
              return adminApi.post("/brand/addBrand", data, params).then((r) => {
                refresh();
                return r;
              });
            }}
          >
            <Select name="categoryId" value={category} onChange={chooseCategory} options={categories} placeholder="Category…" />
            <Select
              name="subCategoryId"
              value={subCategory}
              onChange={(e) => {
                setSubCategory(e.target.value);
                pickSubCategory(e.target.value);
              }}
              options={subCategories}
              placeholder="Sub-category…"
            />
          </ImageForm>
        </div>
      </div>
      <Tree version={version} onChanged={reload} />
    </>
  );
}

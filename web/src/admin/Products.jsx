import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { adminApi, errorMessage } from "./adminApi";
import { useCatalog } from "./useCatalog";

function AddProduct({ onCreated }) {
  const { categories, subCategories, brands, pickCategory, pickSubCategory } = useCatalog();
  const [ids, setIds] = useState({ categoryId: "", subCategoryId: "", brandId: "" });
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    data.set("specs", "{}"); // the API expects a JSON string
    if (!data.get("desc")) data.delete("desc"); // the API rejects an empty description
    setBusy(true);
    try {
      await adminApi.post("/product/addProduct", data, ids);
      toast.success("Product created");
      form.reset();
      onCreated();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const field = "form-control mb-3";
  return (
    <form onSubmit={submit} className="card mb-4">
      <div className="card-body">
        <h5 className="card-title">Add product</h5>
        <div className="row">
          <div className="col-md-4">
            <select
              className="form-select mb-3"
              required
              value={ids.categoryId}
              onChange={(e) => {
                setIds({ categoryId: e.target.value, subCategoryId: "", brandId: "" });
                pickCategory(e.target.value);
              }}
            >
              <option value="">Category…</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
            <select
              className="form-select mb-3"
              required
              value={ids.subCategoryId}
              onChange={(e) => {
                setIds({ ...ids, subCategoryId: e.target.value, brandId: "" });
                pickSubCategory(e.target.value);
              }}
            >
              <option value="">Sub-category…</option>
              {subCategories.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
            <select
              className="form-select mb-3"
              required
              value={ids.brandId}
              onChange={(e) => setIds({ ...ids, brandId: e.target.value })}
            >
              <option value="">Brand…</option>
              {brands.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="col-md-4">
            <input className={field} name="title" placeholder="Title" required />
            <textarea className={field} name="desc" placeholder="Description" rows="2" />
            <input className={field} type="file" name="image" accept="image/*" multiple required />
          </div>
          <div className="col-md-4">
            <input className={field} type="number" min="0" step="0.01" name="basePrice" placeholder="Price (EGP)" required />
            <input className={field} type="number" min="0" max="100" name="discount" placeholder="Discount %" defaultValue="0" />
            <input className={field} type="number" min="0" name="stock" placeholder="Stock" required />
          </div>
        </div>
        <button className="btn btn-dark" disabled={busy}>{busy ? "Uploading…" : "Create product"}</button>
        <span className="text-muted small ms-3">Up to 3 images.</span>
      </div>
    </form>
  );
}

export default function Products() {
  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(1);
  const size = 10;

  const load = useCallback(async () => {
    try {
      const { data } = await adminApi.get("/product/getAllProduct", { page, size });
      setProducts(data.data);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const [imageBusy, setImageBusy] = useState(null);
  const [editing, setEditing] = useState(null); // { _id, title, basePrice, discount, stock }

  async function saveEdit() {
    try {
      const { _id, title, basePrice, discount, stock } = editing;
      await adminApi.put(
        "/product/updateProduct",
        { title, basePrice: Number(basePrice), discount: Number(discount), stock: Number(stock) },
        { productId: _id }
      );
      toast.success("Product updated");
      setEditing(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function addImages(product, files) {
    if (!files.length) return;
    const data = new FormData();
    [...files].forEach((f) => data.append("image", f));
    setImageBusy(product._id);
    try {
      await adminApi.post("/product/addImages", data, { productId: product._id });
      toast.success("Images added");
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setImageBusy(null);
    }
  }

  async function removeImage(product, publicId) {
    if (!window.confirm("Remove this image?")) return;
    setImageBusy(product._id);
    try {
      await adminApi.delete("/product/deleteImage", { productId: product._id, publicId });
      toast.success("Image removed");
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setImageBusy(null);
    }
  }

  async function remove(product) {
    if (!window.confirm(`Delete "${product.title}"?`)) return;
    try {
      await adminApi.delete("/product/deleteProduct", { productId: product._id });
      toast.success("Deleted");
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <>
      <h1 className="h3 fw-bolder mb-4">Products</h1>
      <AddProduct onCreated={load} />

      <div className="table-responsive card">
        <table className="table align-middle m-0">
          <thead>
            <tr><th /><th>Title</th><th>Price (base when editing)</th><th>Discount</th><th>Stock</th><th /></tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const isEditing = editing?._id === p._id;
              const num = (key, width = 90) => (
                <input
                  type="number"
                  min="0"
                  className="form-control form-control-sm"
                  style={{ width }}
                  value={editing[key]}
                  onChange={(e) => setEditing({ ...editing, [key]: e.target.value })}
                />
              );
              return (
                <React.Fragment key={p._id}>
                <tr>
                  <td style={{ width: 60 }}>
                    {p.Images?.[0] && <img src={p.Images[0].secure_url} alt="" width="48" height="48" style={{ objectFit: "cover", borderRadius: 8 }} />}
                  </td>
                  <td>
                    {isEditing ? (
                      <input className="form-control form-control-sm" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
                    ) : (
                      p.title
                    )}
                  </td>
                  <td>{isEditing ? num("basePrice") : `${p.appliedPrice?.toFixed(2)} EGP`}</td>
                  <td>{isEditing ? num("discount", 70) : `${p.discount}%`}</td>
                  <td className={!isEditing && p.stock <= 5 ? "text-danger fw-bold" : ""}>{isEditing ? num("stock", 80) : p.stock === 0 ? <span className="badge bg-danger">Sold out</span> : p.stock}</td>
                  <td className="text-end text-nowrap">
                    {isEditing ? (
                      <>
                        <button className="btn btn-sm bg-main me-2" onClick={saveEdit}>Save</button>
                        <button className="btn btn-sm btn-outline-secondary" onClick={() => setEditing(null)}>Cancel</button>
                      </>
                    ) : (
                      <>
                        <button
                          className="btn btn-sm bg-outline-main me-2"
                          onClick={() => setEditing({ _id: p._id, title: p.title, basePrice: p.basePrice, discount: p.discount, stock: p.stock })}
                        >
                          Edit
                        </button>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => remove(p)}>Delete</button>
                      </>
                    )}
                  </td>
                </tr>
                {isEditing && (
                  <tr>
                    <td colSpan="6">
                      <div className="d-flex flex-wrap align-items-center gap-3 py-2">
                        {(p.Images || []).map((img) => (
                          <div key={img.public_id} className="position-relative">
                            <img src={img.secure_url} alt="" width="84" height="84" style={{ objectFit: "cover", borderRadius: 8 }} />
                            <button
                              type="button"
                              className="btn btn-sm btn-danger position-absolute top-0 end-0 py-0 px-1"
                              title={p.Images.length <= 1 ? "A product needs at least one image" : "Remove image"}
                              disabled={imageBusy === p._id || p.Images.length <= 1}
                              onClick={() => removeImage(p, img.public_id)}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        <label className="btn btn-sm btn-outline-secondary mb-0">
                          {imageBusy === p._id ? "Working…" : "+ Add images"}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/gif"
                            multiple
                            hidden
                            disabled={imageBusy === p._id}
                            onChange={(e) => { addImages(p, e.target.files); e.target.value = ""; }}
                          />
                        </label>
                        <span className="text-muted small">Up to 5 images. Without Cloudinary keys, each image must be 1 MB or smaller.</span>
                      </div>
                    </td>
                  </tr>
                )}
                </React.Fragment>
              );
            })}
            {products.length === 0 && (
              <tr><td colSpan="6" className="text-center text-muted py-4">No products</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="d-flex justify-content-center gap-2 mt-3">
        <button className="btn btn-outline-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="align-self-center">Page {page}</span>
        <button className="btn btn-outline-secondary" disabled={products.length < size} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </>
  );
}

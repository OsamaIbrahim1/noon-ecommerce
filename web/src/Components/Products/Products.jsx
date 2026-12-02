import axios from 'axios'
import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet'
import { API_URL } from "../../config";
import ProductCard from '../ProductCard/ProductCard'

const PAGE_SIZE = 12
const headers = () => ({ accesstoken: 'accesstoken_' + localStorage.getItem('userToken') })

// Page numbers to show: 1 … 4 5 [6] 7 8 … 20
function pageWindow(page, pages) {
    const set = new Set([1, pages, page, page - 1, page + 1, page - 2, page + 2])
    const list = [...set].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)
    return list.flatMap((n, i) => (i > 0 && n - list[i - 1] > 1 ? ['gap' + n, n] : [n]))
}

function Pagination({ page, pages, onChange }) {
    if (pages <= 1) return null
    return <nav aria-label="Pages" className="mt-4">
        <ul className="pagination justify-content-center flex-wrap">
            <li className={`page-item ${page === 1 ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => onChange(page - 1)}>Previous</button>
            </li>
            {pageWindow(page, pages).map((n) => typeof n === 'string'
                ? <li key={n} className="page-item disabled"><span className="page-link">…</span></li>
                : <li key={n} className={`page-item page-link-main ${n === page ? 'active' : ''}`}>
                    <button className="page-link" onClick={() => onChange(n)} aria-current={n === page ? 'page' : undefined}>{n}</button>
                </li>)}
            <li className={`page-item ${page === pages ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => onChange(page + 1)}>Next</button>
            </li>
        </ul>
    </nav>
}

export default function Products() {
    const [params, setParams] = useSearchParams()
    const [result, setResult] = useState({ data: [], pagination: { page: 1, pages: 1, total: 0 } })
    const [isloading, setisloading] = useState(true)
    const [tree, setTree] = useState([])
    const [filtersOpen, setFiltersOpen] = useState(false)

    const get = (key) => params.get(key) || ''
    const page = Math.max(1, Number(get('page')) || 1)

    // price boxes are applied on submit, so typing does not fire a request per key stroke
    const [price, setPrice] = useState({ minPrice: get('minPrice'), maxPrice: get('maxPrice') })
    useEffect(() => setPrice({ minPrice: get('minPrice'), maxPrice: get('maxPrice') }), [params]) // eslint-disable-line react-hooks/exhaustive-deps

    function update(patch) {
        const next = new URLSearchParams(params)
        Object.entries(patch).forEach(([key, value]) => {
            if (value === '' || value == null || value === false) next.delete(key)
            else next.set(key, String(value))
        })
        if (!('page' in patch)) next.delete('page') // any filter change goes back to page 1
        setParams(next)
    }

    useEffect(() => {
        axios.get(`${API_URL}/category/getAllCategoryWithSubCategoryWithBrand`, { headers: headers() })
            .then(({ data }) => setTree(data.data || []))
            .catch(() => setTree([]))
    }, [])

    useEffect(() => {
        let cancelled = false
        setisloading(true)
        axios.get(`${API_URL}/product/search`, { params: { ...Object.fromEntries(params), size: PAGE_SIZE } })
            .then(({ data }) => { if (!cancelled) setResult({ data: data.data || [], pagination: data.pagination }) })
            .catch(() => { if (!cancelled) setResult({ data: [], pagination: { page: 1, pages: 1, total: 0 } }) })
            .finally(() => { if (!cancelled) setisloading(false) })
        window.scrollTo({ top: 0, behavior: 'smooth' })
        return () => { cancelled = true }
    }, [params])

    const category = tree.find((c) => c._id === get('categoryId'))
    const subCategories = category?.subCategories || []
    const subCategory = subCategories.find((s) => s._id === get('subCategoryId'))
    const brands = useMemo(
        () => subCategory ? subCategory.Brands || [] : subCategories.flatMap((s) => s.Brands || []),
        [subCategory, subCategories]
    )

    const activeCount = ['q', 'categoryId', 'subCategoryId', 'brandId', 'minPrice', 'maxPrice', 'minRate', 'inStock'].filter((k) => get(k)).length
    const { total, pages } = result.pagination
    const q = get('q')

    return <>
        <Helmet><title>Products</title></Helmet>
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <h1 className="h3 fw-bolder m-0">
                {q ? <>Results for “{q}”</> : 'All products'}
                <span className="text-muted fs-6 ms-2">{total} items</span>
            </h1>
            <div className="d-flex gap-2">
                <button className="btn btn-sm btn-outline-secondary d-lg-none" onClick={() => setFiltersOpen((o) => !o)}>
                    <i className="fa-solid fa-sliders me-2"></i>Filters{activeCount ? ` (${activeCount})` : ''}
                </button>
                <select className="form-select form-select-sm" style={{ width: 190 }} value={get('sort') || 'newest'} onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })} aria-label="Sort">
                    <option value="newest">Newest</option>
                    <option value="price_asc">Price: low to high</option>
                    <option value="price_desc">Price: high to low</option>
                    <option value="rate">Top rated</option>
                    <option value="discount">Biggest discount</option>
                </select>
            </div>
        </div>

        <div className="row g-4">
            <aside className={`col-lg-3 ${filtersOpen ? '' : 'd-none d-lg-block'}`}>
                <div className="card filters-card"><div className="card-body">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                        <h2 className="h6 fw-bold m-0">Filters</h2>
                        {activeCount > 0 && <button className="btn btn-link btn-sm p-0" onClick={() => setParams({})}>Clear all</button>}
                    </div>

                    <label className="form-label small fw-semibold" htmlFor="f-category">Category</label>
                    <select id="f-category" className="form-select form-select-sm mb-3" value={get('categoryId')}
                        onChange={(e) => update({ categoryId: e.target.value, subCategoryId: '', brandId: '' })}>
                        <option value="">All categories</option>
                        {tree.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                    </select>

                    {category && <>
                        <label className="form-label small fw-semibold" htmlFor="f-sub">Sub-category</label>
                        <select id="f-sub" className="form-select form-select-sm mb-3" value={get('subCategoryId')}
                            onChange={(e) => update({ subCategoryId: e.target.value, brandId: '' })}>
                            <option value="">All sub-categories</option>
                            {subCategories.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                        </select>
                    </>}

                    {category && brands.length > 0 && <>
                        <label className="form-label small fw-semibold" htmlFor="f-brand">Brand</label>
                        <select id="f-brand" className="form-select form-select-sm mb-3" value={get('brandId')} onChange={(e) => update({ brandId: e.target.value })}>
                            <option value="">All brands</option>
                            {brands.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                        </select>
                    </>}

                    <form onSubmit={(e) => { e.preventDefault(); update(price) }} className="mb-3">
                        <label className="form-label small fw-semibold">Price (EGP)</label>
                        <div className="d-flex gap-2">
                            <input className="form-control form-control-sm" type="number" min="0" placeholder="Min" aria-label="Minimum price"
                                value={price.minPrice} onChange={(e) => setPrice({ ...price, minPrice: e.target.value })} />
                            <input className="form-control form-control-sm" type="number" min="0" placeholder="Max" aria-label="Maximum price"
                                value={price.maxPrice} onChange={(e) => setPrice({ ...price, maxPrice: e.target.value })} />
                            <button className="btn btn-sm bg-main px-3" type="submit">Go</button>
                        </div>
                    </form>

                    <label className="form-label small fw-semibold" htmlFor="f-rate">Rating</label>
                    <select id="f-rate" className="form-select form-select-sm mb-3" value={get('minRate')} onChange={(e) => update({ minRate: e.target.value })}>
                        <option value="">Any rating</option>
                        <option value="4.5">4.5 and up</option>
                        <option value="4">4 and up</option>
                        <option value="3">3 and up</option>
                    </select>

                    <div className="form-check">
                        <input className="form-check-input" type="checkbox" id="f-stock" checked={get('inStock') === 'true'}
                            onChange={(e) => update({ inStock: e.target.checked ? 'true' : '' })} />
                        <label className="form-check-label small" htmlFor="f-stock">In stock only</label>
                    </div>
                </div></div>
            </aside>

            <section className="col-lg-9">
                {isloading ? <div className="text-center py-5"><i className="fas fa-spin fa-2x fa-spinner"></i></div> : result.data.length === 0 ?
                    <div className="empty-state"><i className="fa-solid fa-magnifying-glass d-block"></i>No products match these filters
                        {activeCount > 0 && <div className="mt-3"><button className="btn btn-outline-secondary btn-sm" onClick={() => setParams({})}>Clear filters</button></div>}
                    </div> :
                    <div className="row g-4">
                        {result.data.map((product) => <div key={product._id} className="col-6 col-md-4">
                            <ProductCard product={product} />
                        </div>)}
                    </div>}
                <Pagination page={page} pages={pages} onChange={(n) => update({ page: n === 1 ? '' : n })} />
            </section>
        </div>
    </>
}

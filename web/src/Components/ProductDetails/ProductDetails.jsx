import axios from 'axios'
import React, { useCallback, useContext, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import Slider from 'react-slick'
import { cartContext } from '../../Context/CartContext'
import toast from 'react-hot-toast'
import { Helmet } from 'react-helmet'
import { API_URL } from "../../config";
import { wishlistContext } from '../../Context/WishlistContext'
import ProductCard from '../ProductCard/ProductCard'

const authHeaders = () => ({ accesstoken: 'accesstoken_' + localStorage.getItem('userToken') })

const Stars = ({ value }) => <span className="rating-color">
    {[1, 2, 3, 4, 5].map((n) => <i key={n} className={`${n <= Math.round(value) ? 'fas' : 'far'} fa-star`}></i>)}
</span>

function Reviews({ productId }) {
    const [reviews, setReviews] = useState([])
    const [rate, setRate] = useState(5)
    const [comment, setComment] = useState('')
    const [busy, setBusy] = useState(false)

    const load = useCallback(() => {
        axios.get(`${API_URL}/review/getAllReviewsforProduct/${productId}`, { headers: authHeaders() })
            .then(({ data }) => setReviews(data.data || []))
            .catch(() => setReviews([])) // the API answers 404 when there are no reviews yet
    }, [productId])

    useEffect(load, [load])

    async function submit(e) {
        e.preventDefault()
        setBusy(true)
        try {
            const body = { reviewRate: Number(rate) }
            if (comment.trim()) body.reviewComment = comment.trim()
            await axios.post(`${API_URL}/review/addReview/${productId}`, body, { headers: authHeaders() })
            toast.success('Thanks for your review', { className: 'toast-success' })
            setComment('')
            load()
        } catch (err) {
            toast.error(err?.response?.data?.error_msg || 'Could not add the review', { className: 'toast-error' })
        } finally {
            setBusy(false)
        }
    }

    return <section className="mt-5">
        <h2 className="section-title h4">Reviews <span className="text-muted fs-6">({reviews.length})</span></h2>
        <div className="row g-4">
            <div className="col-lg-7">
                {reviews.length === 0 ? <div className="empty-state py-4"><i className="fa-regular fa-comment-dots d-block"></i>No reviews yet</div> :
                    reviews.map((r) => <div key={r._id} className="card mb-3">
                        <div className="card-body">
                            <div className="d-flex justify-content-between">
                                <strong>Customer</strong>
                                <Stars value={r.reviewRate} />
                            </div>
                            {r.reviewComment && <p className="mb-0 mt-2">{r.reviewComment}</p>}
                        </div>
                    </div>)}
            </div>
            <div className="col-lg-5">
                <form onSubmit={submit} className="card">
                    <div className="card-body">
                        <h3 className="h6 fw-bold mb-3">Write a review</h3>
                        <label className="form-label small" htmlFor="rate">Rating</label>
                        <select id="rate" className="form-select mb-3" value={rate} onChange={(e) => setRate(e.target.value)}>
                            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>)}
                        </select>
                        <textarea className="form-control mb-3" rows={3} placeholder="Share your experience (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
                        <button className="btn bg-main w-100" disabled={busy}>{busy ? 'Sending…' : 'Submit review'}</button>
                        <div className="small text-muted mt-2">Only customers with a delivered order can review a product.</div>
                    </div>
                </form>
            </div>
        </div>
    </section>
}

function Related({ productId }) {
    const [items, setItems] = useState([])
    useEffect(() => {
        axios.get(`${API_URL}/product/related/${productId}`)
            .then(({ data }) => setItems(data.data || []))
            .catch(() => setItems([]))
    }, [productId])
    if (items.length === 0) return null
    return <section className="mt-5">
        <h2 className="section-title h4">You may also like</h2>
        <div className="row g-4">
            {items.slice(0, 8).map((p) => <div key={p._id} className="col-6 col-md-4 col-lg-3"><ProductCard product={p} /></div>)}
        </div>
    </section>
}

export default function ProductDetails() {
    const [product, setProduct] = useState(null)
    const [isloading, setisloading] = useState(true)
    const [qty, setQty] = useState(1)
    const { addToCart, setnumberOfCartItem } = useContext(cartContext)
    const { ids: wished, toggle: toggleWish } = useContext(wishlistContext)
    const params = useParams()

    useEffect(() => {
        setisloading(true)
        axios.get(`${API_URL}/product/getProductById/${params.productId}`)
            .then(({ data }) => setProduct(data.data))
            .catch(() => setProduct(null))
            .finally(() => setisloading(false))
    }, [params.productId])

    async function add() {
        try {
            const response = await addToCart(product._id, qty)
            if (response?.data?.success) {
                setnumberOfCartItem(response.data.data.products.length)
                toast.success(response.data.message, { duration: 2000, className: 'toast-success' })
            }
        } catch (err) {
            toast.error(err?.response?.status === 403 ? 'This is a staff account. Log in with a customer account to shop.' : (err?.response?.data?.error_msg || 'Could not add to cart'), { className: 'toast-error' })
        }
    }

    if (isloading) return <div className="text-center py-5"><i className="fas fa-spin fa-2x fa-spinner"></i></div>
    if (!product) return <div className="empty-state"><i className="fa-solid fa-circle-exclamation d-block"></i>Product not found</div>

    const settings = { dots: true, infinite: product.Images.length > 1, speed: 500, slidesToShow: 1, slidesToScroll: 1 }
    const hasDiscount = Number(product.discount) > 0
    const colors = product.specs?.color || []
    const sizes = product.specs?.size || []

    return <>
        <Helmet><title>{product.title}</title></Helmet>
        <div className="row g-4 align-items-start">
            <div className="col-md-5">
                <div className="card overflow-hidden">
                    {product.Images.length === 1
                        ? <img className="w-100" style={{ aspectRatio: '1/1', objectFit: 'cover' }} src={product.Images[0].secure_url} alt={product.title} />
                        : <Slider {...settings}>
                            {product.Images.map((image) => <img key={image.public_id} className="w-100" style={{ aspectRatio: '1/1', objectFit: 'cover' }} src={image.secure_url} alt="" />)}
                        </Slider>}
                </div>
            </div>
            <div className="col-md-7">
                <h1 className="h3 fw-bolder">{product.title}</h1>
                <div className="mb-3"><Stars value={product.rate} /> <span className="text-muted small ms-1">{product.rate}</span></div>
                <div className="mb-3">
                    <span className="fs-2 fw-bolder">{product.appliedPrice?.toFixed(2)} EGP</span>
                    {hasDiscount && <>
                        <s className="text-muted ms-2">{product.basePrice?.toFixed(2)}</s>
                        <span className="badge bg-main ms-2">-{product.discount}%</span>
                    </>}
                </div>
                <p className="text-muted">{product.desc}</p>
                <ul className="list-unstyled small mb-4">
                    <li><strong>In stock:</strong> {product.stock > 0 ? product.stock : 'Out of stock'}</li>
                    {colors.length > 0 && <li><strong>Colors:</strong> {colors.join(', ')}</li>}
                    {sizes.length > 0 && <li><strong>Sizes:</strong> {sizes.join(', ')}</li>}
                </ul>
                <div className="d-flex gap-3 align-items-center">
                    <input type="number" min="1" max={Math.max(product.stock, 1)} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} className="form-control" style={{ width: 90 }} aria-label="Quantity" />
                    <button onClick={add} disabled={product.stock <= 0} className="btn bg-main px-4 flex-grow-1">
                        <i className="fa-solid fa-cart-plus me-2"></i>{product.stock > 0 ? 'Add to cart' : 'Out of stock'}
                    </button>
                    <button type="button" className="btn btn-outline-secondary" onClick={() => toggleWish(product._id)}
                        aria-label={wished.has(product._id) ? 'Remove from wishlist' : 'Add to wishlist'} aria-pressed={wished.has(product._id)}>
                        <i className={`${wished.has(product._id) ? 'fa-solid text-danger' : 'fa-regular'} fa-heart`}></i>
                    </button>
                </div>
            </div>
        </div>
        <Related productId={product._id} />
        <Reviews productId={product._id} />
    </>
}

import React, { useContext, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { cartContext } from '../../Context/CartContext'
import { wishlistContext } from '../../Context/WishlistContext'

// One card used by every product list (home, products, category, brand).
export default function ProductCard({ product }) {
    const { addToCart, setnumberOfCartItem } = useContext(cartContext)
    const { ids, toggle } = useContext(wishlistContext)
    const [busy, setBusy] = useState(false)
    const liked = ids.has(product._id)

    const image = product.Images?.[0]?.secure_url
    const hasDiscount = Number(product.discount) > 0
    const out = Number(product.stock) <= 0

    async function add() {
        setBusy(true)
        try {
            const response = await addToCart(product._id, 1)
            if (response?.data?.success) {
                setnumberOfCartItem(response.data.data.products.length)
                toast.success(response.data.message, { duration: 2000, className: 'toast-success' })
            }
        } catch (err) {
            toast.error(err?.response?.status === 403 ? 'This is a staff account. Log in with a customer account to shop.' : (err?.response?.data?.error_msg || 'Could not add to cart'), { duration: 2500, className: 'toast-error' })
        } finally {
            setBusy(false)
        }
    }

    return <div className="p-card h-100 d-flex flex-column position-relative">
        <Link to={`/getProductById/${product._id}`} className="d-block">
            <div className="p-img">
                {image ? <img src={image} alt={product.title} loading="lazy" /> : null}
                {hasDiscount && <span className="badge-off">-{product.discount}%</span>}
            </div>
        </Link>
        <button
            type="button"
            className={`wish-btn${liked ? ' on' : ''}`}
            onClick={() => toggle(product._id)}
            aria-label={liked ? 'Remove from wishlist' : 'Add to wishlist'}
            aria-pressed={liked}
        >
            <i className={`${liked ? 'fa-solid' : 'fa-regular'} fa-heart`}></i>
        </button>
        <div className="p-body d-flex flex-column flex-grow-1">
            <Link to={`/getProductById/${product._id}`}>
                <h3 className="p-title">{product.title}</h3>
            </Link>
            <p className="p-desc">{product.desc}</p>
            <div className="d-flex justify-content-between align-items-center mt-auto">
                <div>
                    <span className="price">{product.appliedPrice?.toFixed(2)} EGP</span>
                    {hasDiscount && <s className="price-old">{product.basePrice?.toFixed(2)}</s>}
                </div>
                <span className="small"><i className="fas fa-star rating-color me-1"></i>{product.rate}</span>
            </div>
            <button onClick={add} disabled={busy || out} className="btn bg-main btn-add">
                {out ? 'Out of stock' : busy ? 'Adding…' : <><i className="fa-solid fa-cart-plus me-2"></i>Add to cart</>}
            </button>
        </div>
    </div>
}

import React, { useCallback, useContext, useEffect, useState } from 'react'
import { cartContext } from '../../Context/CartContext'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet'

const errorOf = (err) => err?.response?.data?.error_msg || 'Something went wrong'

export default function Cart() {
    const { addToCart, getLoggedUserCart, removeItem, clearCart, setnumberOfCartItem } = useContext(cartContext)
    const [cart, setCart] = useState(null)
    const [isloading, setisloading] = useState(true)
    const [busy, setBusy] = useState(false)

    const apply = useCallback((data) => {
        const products = data?.products || []
        setCart(products.length ? data : null)
        setnumberOfCartItem(products.length)
    }, [setnumberOfCartItem])

    useEffect(() => {
        getLoggedUserCart()
            .then((response) => apply(response.data.data))
            .catch(() => apply(null)) // the API answers 404 for an empty cart
            .finally(() => setisloading(false))
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    async function run(action) {
        setBusy(true)
        try {
            const response = await action()
            return response
        } catch (err) {
            toast.error(errorOf(err), { className: 'toast-error' })
        } finally {
            setBusy(false)
        }
    }

    const changeQuantity = async (productId, quantity) => {
        const response = await run(() => addToCart(productId, quantity))
        if (response?.data?.success) apply(response.data.data)
    }

    const remove = async (productId) => {
        const response = await run(() => removeItem(productId))
        if (response?.data?.success) {
            apply(response.data.data)
            toast.success('Item removed', { className: 'toast-success' })
        }
    }

    const clearAll = async () => {
        if (!window.confirm('Remove every item from your cart?')) return
        const response = await run(() => clearCart(cart._id))
        if (response) {
            apply(null)
            toast.success('Cart cleared', { className: 'toast-success' })
        }
    }

    return <>
        <Helmet><title>Cart</title></Helmet>
        <h1 className="h3 fw-bolder mb-3">Shopping cart</h1>
        {isloading ? <div className="text-center py-5"><i className="fas fa-spin fa-2x fa-spinner"></i></div> : !cart ?
            <div className="empty-state">
                <i className="fa-solid fa-cart-shopping d-block"></i>
                <p>Your cart is empty.</p>
                <Link className="btn bg-main" to="/products">Browse products</Link>
            </div> :
            <div className="row g-4">
                <div className="col-lg-8">
                    {cart.products.map((product) => <div key={product.productId} className="card mb-3">
                        <div className="card-body d-flex gap-3 align-items-center">
                            <img src={product.coverImage} alt="" width={84} height={84} style={{ objectFit: 'cover', borderRadius: 12 }} />
                            <div className="flex-grow-1">
                                <h2 className="h6 fw-bold mb-1">{product.title}</h2>
                                <div className="text-main fw-bold">{product.finalPrice.toFixed(2)} EGP</div>
                                <button disabled={busy} onClick={() => remove(product.productId)} className="btn btn-link btn-sm text-danger p-0 mt-1">
                                    <i className="fa-regular fa-trash-can me-1"></i>Remove
                                </button>
                            </div>
                            <div className="d-flex align-items-center gap-2">
                                <button disabled={busy} onClick={() => product.quantity === 1 ? remove(product.productId) : changeQuantity(product.productId, product.quantity - 1)} className="btn btn-icon" aria-label="Decrease">−</button>
                                <span className="fw-bold" style={{ minWidth: 20, textAlign: 'center' }}>{product.quantity}</span>
                                <button disabled={busy} onClick={() => changeQuantity(product.productId, product.quantity + 1)} className="btn btn-icon" aria-label="Increase">+</button>
                            </div>
                        </div>
                    </div>)}
                    <button onClick={clearAll} disabled={busy} className="btn btn-sm btn-outline-secondary">Clear cart</button>
                </div>
                <div className="col-lg-4">
                    <div className="card">
                        <div className="card-body">
                            <h2 className="h6 fw-bold mb-3">Order summary</h2>
                            <div className="d-flex justify-content-between mb-2"><span className="text-muted">Items</span><span>{cart.products.reduce((n, p) => n + p.quantity, 0)}</span></div>
                            <div className="d-flex justify-content-between fs-5 fw-bolder"><span>Subtotal</span><span>{cart.subTotal?.toFixed(2)} EGP</span></div>
                            <Link className="btn bg-main w-100 mt-3" to="/checkout">Checkout</Link>
                        </div>
                    </div>
                </div>
            </div>}
    </>
}

import React, { useCallback, useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { Link, useParams } from 'react-router-dom'
import { Helmet } from 'react-helmet'
import toast from 'react-hot-toast'
import { orderContext } from '../../Context/OrderContext'
import { API_URL } from '../../config'

export default function OrderDetails() {
    const { orderId } = useParams()
    const { getOrderDetails } = useContext(orderContext)
    const [order, setOrder] = useState(null)
    const [isloading, setisloading] = useState(true)
    const [busy, setBusy] = useState(false)

    const load = useCallback(async () => {
        try {
            const response = await getOrderDetails(orderId)
            setOrder(response.data.data)
        } catch (e) {
            setOrder(null)
        } finally {
            setisloading(false)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [orderId])

    useEffect(() => { load() }, [load])

    async function cancel() {
        if (!window.confirm('Cancel this order?')) return
        setBusy(true)
        try {
            await axios.post(`${API_URL}/order/cancelOrder`, null, {
                params: { orderId },
                headers: { accesstoken: 'accesstoken_' + localStorage.getItem('userToken') },
            })
            toast.success('Order cancelled', { className: 'toast-success' })
            load()
        } catch (err) {
            toast.error(err?.response?.data?.error_msg || 'Could not cancel the order', { className: 'toast-error' })
        } finally {
            setBusy(false)
        }
    }

    if (isloading) return <div className="text-center py-5"><i className="fas fa-spin fa-2x fa-spinner"></i></div>
    if (!order) return <div className="empty-state"><i className="fa-solid fa-circle-exclamation d-block"></i>Order not found</div>

    const canCancel = ['Pending', 'Placed'].includes(order.orderStatus)
    const ship = order.shippingAddress || {}

    return <>
        <Helmet><title>Order details</title></Helmet>
        <Link to="/orders" className="small text-muted"><i className="fa-solid fa-arrow-left me-1"></i>Back to orders</Link>
        <div className="d-flex flex-wrap justify-content-between align-items-center my-3 gap-2">
            <h1 className="h3 fw-bolder m-0">Order #{order._id.slice(-6).toUpperCase()}</h1>
            <span className={`status-badge status-${order.orderStatus}`}>{order.orderStatus}</span>
        </div>
        <div className="row g-4">
            <div className="col-lg-8">
                <div className="card">
                    <div className="card-body">
                        <h2 className="h6 fw-bold mb-3">Items</h2>
                        {order.orderItems.map((item) => <div key={item._id || item.product} className="d-flex justify-content-between py-2 border-bottom">
                            <span>{item.title} <span className="text-muted">× {item.quantity}</span></span>
                            <span>{(item.price * item.quantity).toFixed(2)} EGP</span>
                        </div>)}
                        <div className="d-flex justify-content-between pt-3 text-muted"><span>Subtotal</span><span>{order.shippingPrice?.toFixed(2)} EGP</span></div>
                        <div className="d-flex justify-content-between pt-2 fs-5 fw-bolder"><span>Total</span><span>{order.totalPrice?.toFixed(2)} EGP</span></div>
                    </div>
                </div>
            </div>
            <div className="col-lg-4">
                <div className="card mb-3">
                    <div className="card-body small">
                        <h2 className="h6 fw-bold mb-3">Delivery</h2>
                        <div>{ship.address}</div>
                        <div>{ship.city}, {ship.country} {ship.postalCode}</div>
                        <div className="mt-2 text-muted">Phone: {order.phoneNumbers}</div>
                    </div>
                </div>
                <div className="card mb-3">
                    <div className="card-body small">
                        <h2 className="h6 fw-bold mb-3">Payment</h2>
                        <div>{order.paymentMethod}</div>
                        <div className="text-muted">{order.isPaid ? 'Paid' : 'Not paid yet'} · {order.isDelivered ? 'Delivered' : 'Not delivered yet'}</div>
                    </div>
                </div>
                {canCancel && <button onClick={cancel} disabled={busy} className="btn btn-outline-danger w-100">{busy ? 'Cancelling…' : 'Cancel order'}</button>}
            </div>
        </div>
    </>
}

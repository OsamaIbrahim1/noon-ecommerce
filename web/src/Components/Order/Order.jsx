import React, { useContext, useEffect, useState } from 'react'
import { orderContext } from '../../Context/OrderContext'
import { Helmet } from 'react-helmet'
import { Link } from 'react-router-dom'

export default function Order() {
    const { getAllOrdersUser } = useContext(orderContext)
    const [orders, setorders] = useState([])
    const [isloading, setisloading] = useState(true)

    useEffect(() => {
        async function load() {
            try {
                const response = await getAllOrdersUser()
                setorders(response?.data?.data || [])
            } catch (e) {
                setorders([])
            } finally {
                setisloading(false)
            }
        }
        load()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    return <>
        <Helmet><title>Your Orders</title></Helmet>
        <h1 className="h3 fw-bolder mb-3">My orders</h1>
        {isloading ? <div className="text-center py-5"><i className="fas fa-spin fa-2x fa-spinner"></i></div> : orders.length === 0 ?
            <div className="empty-state">
                <i className="fa-solid fa-bag-shopping d-block"></i>
                <p>You have no orders yet.</p>
                <Link className="btn bg-main" to="/products">Start shopping</Link>
            </div> :
            orders.map((order) => <div key={order._id} className="order p-3 mb-3">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                    <div>
                        <div className="small text-muted">Order #{order._id.slice(-6).toUpperCase()} · {new Date(order.createdAt).toLocaleDateString()}</div>
                        <div className="fw-semibold mt-1">
                            {order.orderItems.map((item) => `${item.title} × ${item.quantity}`).join(', ')}
                        </div>
                    </div>
                    <span className={`status-badge status-${order.orderStatus}`}>{order.orderStatus}</span>
                </div>
                <div className="d-flex flex-wrap justify-content-between align-items-center mt-3">
                    <div className="small text-muted">
                        {order.paymentMethod} · {order.isPaid ? 'Paid' : 'Not paid'} · {order.isDelivered ? 'Delivered' : 'Not delivered'}
                    </div>
                    <div className="d-flex align-items-center gap-3">
                        <strong>{order.totalPrice?.toFixed(2)} EGP</strong>
                        <Link className="btn btn-sm bg-outline-main" to={`/orderDetails/${order._id}`}>Details</Link>
                    </div>
                </div>
            </div>)}
    </>
}

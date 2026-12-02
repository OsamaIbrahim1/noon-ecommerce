import { useFormik } from 'formik'
import React, { useContext, useState } from 'react'
import { orderContext } from '../../Context/OrderContext'
import toast from 'react-hot-toast';
import { cartContext } from '../../Context/CartContext';
import { Helmet } from 'react-helmet';
import { useNavigate } from 'react-router-dom';

export default function CheckOut() {
    const navigate = useNavigate()
    const { convertCartToOrder, onlinePayment, paymobPayment } = useContext(orderContext);
    const { setnumberOfCartItem } = useContext(cartContext);

    const [isloading, setisloading] = useState(false)

    async function handleSubmit(values) {
        setisloading(true)
        try {
            // an empty coupon field must not be sent (the API rejects empty strings)
            const payload = { ...values }
            if (!payload.couponCode.trim()) delete payload.couponCode
            let response = await convertCartToOrder(payload)
            if (!response?.data?.success) return
            setnumberOfCartItem(0) // the cart was converted into the order

            if (values.paymentMethod === 'Stripe' || values.paymentMethod === 'Paymob') {
                // Online payment: send the customer to the provider's hosted checkout
                const pay = values.paymentMethod === 'Stripe' ? onlinePayment : paymobPayment
                let responsePayment = await pay(response.data.data._id)
                window.location.href = responsePayment.data.data.url
                return
            }

            toast.success(response.data.message, {
                duration: 2000,
                style: { fontSize: 15 },
                className: 'toast-success',
            })
            navigate('/Orders')
        } catch (err) {
            toast.error(err?.response?.data?.error_msg || 'Something went wrong, please try again')
        } finally {
            setisloading(false)
        }
    }

    let formik = useFormik({
        initialValues:
        {
            couponCode: "",
            paymentMethod: "Cash",
            phoneNumbers: "",
            address: "",
            city: "",
            postalCode: "",
            country: ""
        },
        onSubmit: handleSubmit
    })

    const field = (id, label, type = 'text', extra = {}) => <div className='mb-3'>
        <label className='form-label small fw-semibold' htmlFor={id}>{label}</label>
        <input required={!extra.optional} type={type} onChange={formik.handleChange} className='form-control' name={id} value={formik.values[id]} id={id} placeholder={extra.placeholder} />
    </div>

    return <>
        <Helmet>
            <title>Checkout</title>
        </Helmet>

        <div className='mx-auto' style={{ maxWidth: 620 }}>
            <h1 className='h3 fw-bolder mb-3'>Checkout</h1>
            <form onSubmit={formik.handleSubmit} className='card'>
                <div className='card-body p-4'>
                    <h2 className='h6 fw-bold mb-3'>Payment method</h2>
                    <select className='form-select mb-4' name='paymentMethod' value={formik.values.paymentMethod} onChange={formik.handleChange}>
                        <option value='Cash'>Cash on delivery</option>
                        <option value='Stripe'>Card (Stripe)</option>
                        <option value='Paymob'>Paymob (card / wallet)</option>
                    </select>

                    <h2 className='h6 fw-bold mb-3'>Delivery details</h2>
                    {field('phoneNumbers', 'Phone', 'tel')}
                    {field('address', 'Address')}
                    <div className='row'>
                        <div className='col-md-6'>{field('country', 'Country')}</div>
                        <div className='col-md-6'>{field('city', 'City')}</div>
                    </div>
                    {field('postalCode', 'Postal code')}
                    {field('couponCode', 'Coupon code (optional)', 'text', { optional: true, placeholder: 'e.g. SAVE10' })}

                    <div className='d-flex justify-content-between mt-4'>
                        <button type='button' className='btn btn-outline-secondary' onClick={() => navigate('/cart')}>Back to cart</button>
                        <button type='submit' disabled={isloading} className='btn bg-main px-4'>
                            {isloading ? <i className='fas fa-spin fa-spinner'></i> : 'Place order'}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    </>
}

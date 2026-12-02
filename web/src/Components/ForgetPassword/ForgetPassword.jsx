import axios from 'axios'
import React, { useState } from 'react'
import * as Yup from 'yup'
import { useFormik } from 'formik'
import { Helmet } from 'react-helmet'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { API_URL } from '../../config'
import AuthShell from '../AuthShell/AuthShell'

const msg = (err) => err?.response?.data?.error_msg || err?.response?.data?.errors?.join(", ") || err?.response?.data?.message || err?.message || "Something went wrong"

export default function ForgetPassword() {
    const [isloading, setisloading] = useState(false)
    const [messageError, setmessageError] = useState('')
    const [sent, setSent] = useState(false)

    const formik = useFormik({
        initialValues: { email: '' },
        validationSchema: Yup.object({
            email: Yup.string().required('Email is required').email('Enter a valid email'),
        }),
        onSubmit: async (values) => {
            setisloading(true)
            setmessageError('')
            try {
                const { data } = await axios.post(`${API_URL}/auth/forgetPassword`, values)
                if (data.success) {
                    setSent(true)
                    toast.success('Check your inbox for the reset link')
                }
            } catch (err) {
                setmessageError(msg(err))
            } finally {
                setisloading(false)
            }
        },
    })

    return <>
        <Helmet><title>Forgot password</title></Helmet>
        <AuthShell title="Forgot your password?" subtitle="Enter your email and we will send you a reset link.">
            {messageError && <div className="alert alert-danger">{messageError}</div>}
            {sent && <div className="alert alert-success">If this email exists, a reset link is on its way.</div>}
            <form onSubmit={formik.handleSubmit} noValidate>
                <div className="mb-3">
                    <label htmlFor="email" className="form-label">Email</label>
                    <input id="email" name="email" type="email" className="form-control" placeholder="you@example.com"
                        onBlur={formik.handleBlur} onChange={formik.handleChange} value={formik.values.email} />
                    {formik.errors.email && formik.touched.email && <div className="text-danger small mt-1">{formik.errors.email}</div>}
                </div>
                <button type="submit" className="btn bg-main text-white w-100" disabled={isloading || !(formik.isValid && formik.dirty)}>
                    {isloading ? <i className="fas fa-spinner fa-spin"></i> : 'Send reset link'}
                </button>
            </form>
            <p className="mt-3 mb-0 text-center"><Link to="/login">Back to login</Link></p>
        </AuthShell>
    </>
}

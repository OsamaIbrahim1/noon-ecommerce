import axios from 'axios'
import React, { useState } from 'react'
import * as Yup from 'yup'
import { useFormik } from 'formik'
import { Helmet } from 'react-helmet'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { API_URL } from '../../config'
import AuthShell from '../AuthShell/AuthShell'
import PasswordInput from '../PasswordInput/PasswordInput'

const msg = (err) => err?.response?.data?.error_msg || err?.response?.data?.errors?.join(", ") || err?.response?.data?.message || err?.message || "Something went wrong"

export default function ResetPassword() {
    const navigate = useNavigate()
    const { token } = useParams()
    const [messageError, setmessageError] = useState('')
    const [isloading, setisloading] = useState(false)

    const formik = useFormik({
        initialValues: { newPassword: '' },
        validationSchema: Yup.object({
            newPassword: Yup.string().required('Password is required').min(6, 'At least 6 characters'),
        }),
        onSubmit: async (values) => {
            setisloading(true)
            setmessageError('')
            try {
                const { data } = await axios.post(`${API_URL}/auth/resetPassword/${token}`, values)
                if (data.success) {
                    toast.success('Password updated, please log in')
                    navigate('/login')
                }
            } catch (err) {
                setmessageError(msg(err))
            } finally {
                setisloading(false)
            }
        },
    })

    return <>
        <Helmet><title>Reset password</title></Helmet>
        <AuthShell title="Choose a new password" subtitle="Pick a password you have not used before.">
            {messageError && <div className="alert alert-danger">{messageError}</div>}
            <form onSubmit={formik.handleSubmit} noValidate>
                <div className="mb-3">
                    <label htmlFor="newPassword" className="form-label">New password</label>
                    <PasswordInput id="newPassword" name="newPassword" className="form-control" placeholder="New password"
                        onBlur={formik.handleBlur} onChange={formik.handleChange} value={formik.values.newPassword} />
                    {formik.errors.newPassword && formik.touched.newPassword && <div className="text-danger small mt-1">{formik.errors.newPassword}</div>}
                </div>
                <button type="submit" className="btn bg-main text-white w-100" disabled={isloading || !(formik.isValid && formik.dirty)}>
                    {isloading ? <i className="fas fa-spinner fa-spin"></i> : 'Save password'}
                </button>
            </form>
            <p className="mt-3 mb-0 text-center"><Link to="/forgetPassword">Request a new link</Link></p>
        </AuthShell>
    </>
}

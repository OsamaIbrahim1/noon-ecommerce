import axios from 'axios'
import React, { useState } from 'react'
import * as Yup from 'yup'
import { useFormik } from 'formik'
import { Helmet } from 'react-helmet'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { API_URL } from '../../config'
import AuthShell from '../AuthShell/AuthShell'
import PasswordInput from '../PasswordInput/PasswordInput'

const msg = (err) => err?.response?.data?.error_msg || err?.response?.data?.errors?.join(", ") || err?.response?.data?.message || err?.message || "Something went wrong"

export default function ChangePassword() {
    const navigate = useNavigate()
    const [messageError, setmessageError] = useState('')
    const [isloading, setisloading] = useState(false)

    const formik = useFormik({
        initialValues: { password: '', newPassword: '' },
        validationSchema: Yup.object({
            password: Yup.string().required('Current password is required').min(6, 'At least 6 characters').max(15, 'At most 15 characters'),
            newPassword: Yup.string().required('New password is required').min(6, 'At least 6 characters').max(15, 'At most 15 characters'),
        }),
        onSubmit: async (values) => {
            setisloading(true)
            setmessageError('')
            try {
                const { data } = await axios.patch(`${API_URL}/auth/updatepassword`, values, {
                    headers: { accesstoken: 'accesstoken_' + localStorage.getItem('userToken') },
                })
                if (data.success) {
                    toast.success(data.message || 'Password changed')
                    navigate('/userProfile')
                }
            } catch (err) {
                setmessageError(msg(err))
            } finally {
                setisloading(false)
            }
        },
    })

    const field = (name, label, ph) => <div className="mb-3">
        <label htmlFor={name} className="form-label">{label}</label>
        <PasswordInput id={name} name={name} className="form-control" placeholder={ph}
            onBlur={formik.handleBlur} onChange={formik.handleChange} value={formik.values[name]} />
        {formik.errors[name] && formik.touched[name] && <div className="text-danger small mt-1">{formik.errors[name]}</div>}
    </div>

    return <>
        <Helmet><title>Change password</title></Helmet>
        <AuthShell title="Change password" subtitle="Enter your current password and a new one.">
            {messageError && <div className="alert alert-danger">{messageError}</div>}
            <form onSubmit={formik.handleSubmit} noValidate>
                {field('password', 'Current password', 'Current password')}
                {field('newPassword', 'New password', 'New password')}
                <button type="submit" className="btn bg-main text-white w-100" disabled={isloading || !(formik.isValid && formik.dirty)}>
                    {isloading ? <i className="fas fa-spinner fa-spin"></i> : 'Change password'}
                </button>
            </form>
            <p className="mt-3 mb-0 text-center"><Link to="/userProfile">Back to profile</Link></p>
        </AuthShell>
    </>
}

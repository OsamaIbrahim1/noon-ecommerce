import axios from 'axios'
import React, { useState } from 'react'
import * as Yup from 'yup'
import { useFormik } from 'formik'
import { Helmet } from 'react-helmet'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { API_URL } from '../../config'
import AuthShell from '../AuthShell/AuthShell'

const msg = (err) => err?.response?.data?.error_msg || err?.response?.data?.errors?.join(", ") || err?.response?.data?.message || err?.message || "Something went wrong"

const FIELDS = [
    ['username', 'Username', 'text'],
    ['email', 'Email', 'email'],
    ['phoneNumber', 'Phone number', 'tel'],
    ['address', 'Address', 'text'],
    ['age', 'Age', 'number'],
]

export default function UpdateAccount() {
    const navigate = useNavigate()
    const [isloading, setisloading] = useState(false)
    const [messageError, setmessageError] = useState('')

    const formik = useFormik({
        initialValues: { username: '', email: '', phoneNumber: '', address: '', age: '' },
        validationSchema: Yup.object({
            username: Yup.string().min(3, 'At least 3 characters').max(20, 'At most 20 characters'),
            email: Yup.string().email('Enter a valid email'),
            phoneNumber: Yup.string().matches(/^01[0125][0-9]{8}$/, 'Phone must be 11 digits, e.g. 01012345678'),
            address: Yup.string(),
            age: Yup.number().typeError('Age must be a number').min(18, 'Minimum age is 18').max(100, 'Maximum age is 100'),
        }),
        onSubmit: async (values) => {
            // send only the fields the user filled in
            const body = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '' && v != null))
            if (!Object.keys(body).length) return setmessageError('Change at least one field')
            setisloading(true)
            setmessageError('')
            try {
                const { data } = await axios.put(`${API_URL}/auth/update`, body, {
                    headers: { accesstoken: 'accesstoken_' + localStorage.getItem('userToken') },
                })
                if (data.success) {
                    toast.success('Account updated')
                    navigate('/userProfile')
                }
            } catch (err) {
                setmessageError(msg(err))
            } finally {
                setisloading(false)
            }
        },
    })

    return <>
        <Helmet><title>Update account</title></Helmet>
        <AuthShell title="Update account" subtitle="Fill only the fields you want to change.">
            {messageError && <div className="alert alert-danger">{messageError}</div>}
            <form onSubmit={formik.handleSubmit} noValidate>
                {FIELDS.map(([name, label, type]) => <div className="mb-3" key={name}>
                    <label htmlFor={name} className="form-label">{label}</label>
                    <input id={name} name={name} type={type} className="form-control" placeholder={label}
                        onBlur={formik.handleBlur} onChange={formik.handleChange} value={formik.values[name]} />
                    {formik.errors[name] && formik.touched[name] && <div className="text-danger small mt-1">{formik.errors[name]}</div>}
                </div>)}
                <div className="d-flex gap-2">
                    <button type="submit" className="btn bg-main text-white flex-grow-1" disabled={isloading || !formik.isValid}>
                        {isloading ? <i className="fas fa-spinner fa-spin"></i> : 'Save changes'}
                    </button>
                    <Link to="/userProfile" className="btn btn-outline-secondary">Back</Link>
                </div>
            </form>
        </AuthShell>
    </>
}

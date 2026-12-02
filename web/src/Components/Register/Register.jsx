import axios from 'axios'
import { useFormik } from 'formik'
import React, { useState } from 'react'
import { Helmet } from 'react-helmet'
import { Link, useNavigate } from 'react-router-dom'
import * as Yup from 'yup'
import AuthShell from '../AuthShell/AuthShell'
import toast from 'react-hot-toast'
import { API_URL } from "../../config";
import PasswordInput from '../PasswordInput/PasswordInput'

export default function Register() {
    let navigate = useNavigate()

    const [isloading, setisloading] = useState(false)
    const [messageError, setmessageError] = useState('')

    async function handleRegister(values) {
        setisloading(true)
        setmessageError('')
        try {
            const { data } = await axios.post(`${API_URL}/auth/signup`, values)
            if (data.success) {
                toast.success('Account created. Check your email to verify it, then log in.', { duration: 5000, className: 'toast-success' })
                navigate('/login')
            }
        } catch (err) {
            setmessageError(`Error : ${err.response?.data?.error_msg || err.message}`)
        } finally {
            setisloading(false)
        }
    }

    let validationSchema = Yup.object({
        username: Yup.string().required('username is required').min(3, 'name minLength is 3').max(10, 'name maxLength is 10'),
        email: Yup.string().required('email is required').email('enter valid email'),
        password: Yup.string().required('passwored is required').min(6, 'password minLength is 6').max(15, 'password maxLength is 15'),
        phoneNumber: Yup.string().required('phone number is required').matches(/^01[0125][0-9]{8}$/, 'phone number should be 11 number'),
        address: Yup.string().required('address is required'),
        role: Yup.string().required("Role is required"),
        age: Yup.number().required('age is required').min(18, 'you must be at least 18').max(100)
    })

    let formik = useFormik({
        initialValues: {
            username: '',
            email: '',
            password: '',
            phoneNumber: '',
            address: '',
            role: 'user',
            age: ''
        },
        validationSchema,
        onSubmit: handleRegister

    })

    const input = (name, label, type = 'text', placeholder = '') => <div className='mb-3'>
        <label htmlFor={name} className='form-label small fw-semibold'>{label}</label>
        {type === 'password'
            ? <PasswordInput placeholder={placeholder} onBlur={formik.handleBlur} onChange={formik.handleChange} value={formik.values[name]} name={name} id={name} />
            : <input placeholder={placeholder} onBlur={formik.handleBlur} className='form-control' onChange={formik.handleChange} value={formik.values[name]} type={type} name={name} id={name} />}
        {formik.errors[name] && formik.touched[name] ? <div className='alert-message mt-1'>{formik.errors[name]}</div> : null}
    </div>

    return <>
        <Helmet>
            <title>Register</title>
        </Helmet>
        <AuthShell title='Create an account' subtitle='Enter your details below'>
            {messageError.length > 0 ? <div className='alert alert-danger'>{messageError}</div> : null}
            <form onSubmit={formik.handleSubmit} noValidate>
                {input('username', 'Username', 'text', '3 to 10 characters')}
                {input('email', 'Email', 'email', 'you@example.com')}
                {input('password', 'Password', 'password', '6 to 15 characters')}
                {input('phoneNumber', 'Phone', 'tel', '01xxxxxxxxx')}
                {input('address', 'Address')}
                {input('age', 'Age', 'number')}
                <button disabled={isloading || !(formik.isValid && formik.dirty)} type='submit' className='btn bg-main px-4 mt-2'>
                    {isloading ? <i className='fas fa-spinner fa-spin'></i> : 'Create account'}
                </button>
                <p className='text-muted small mt-4 mb-0'>Already have an account? <Link to='/login' className='text-main fw-semibold'>Log in</Link></p>
            </form>
        </AuthShell>
    </>
}

import axios from 'axios'
import { useFormik } from 'formik'
import React, { useState } from 'react'
import { Helmet } from 'react-helmet'
import { Link, useNavigate } from 'react-router-dom'
import * as Yup from 'yup'
import AuthShell from '../AuthShell/AuthShell'
import { API_URL } from "../../config";
import toast from 'react-hot-toast'
import PasswordInput from '../PasswordInput/PasswordInput'


export default function Login({ saveUserData }) {
    let navigate = useNavigate()

    const [isloading, setisloading] = useState(false)
    const [messageError, setmessageError] = useState('')
    const [unverifiedEmail, setUnverifiedEmail] = useState('')
    const [resending, setResending] = useState(false)

    async function handleLogin(values) {
        setisloading(true)
        setmessageError('')
        setUnverifiedEmail('')
        let data
        try {
            const response = await axios.post(`${API_URL}/auth/signin`, values)
            data = response.data
        } catch (err) {
            setisloading(false)
            if (err.response?.data?.code === 'EMAIL_NOT_VERIFIED') {
                setUnverifiedEmail(values.email)
                return
            }
            setmessageError(`Error : ${err.response?.data?.error_msg || err.message}`)
            return
        }
        if (data.success) {
            localStorage.setItem('userToken', data.data.token)
            saveUserData()
            setisloading(false)
            navigate('/')
        }
    }

    let validationSchema = Yup.object({
        email: Yup.string().required('email is required').email('enter valid email'),
        password: Yup.string().required('passwored is required').min(6, 'password minLength is 6').max(15, 'password maxLength is 15'),
    })

    let formik = useFormik({
        initialValues: {
            email: '',
            password: '',
        },
        validationSchema,
        onSubmit: handleLogin
    })

    async function resend() {
        setResending(true)
        try {
            await axios.post(`${API_URL}/auth/resendVerification`, { email: unverifiedEmail })
            toast.success('Confirmation e-mail sent again. Check your inbox and spam folder.')
        } catch (e) {
            toast.error(e.response?.data?.error_msg || 'Could not send the e-mail, try again later')
        } finally {
            setResending(false)
        }
    }

    const err = (name) => formik.errors[name] && formik.touched[name] ? <div className='alert-message mt-1'>{formik.errors[name]}</div> : null

    return <>
        <Helmet>
            <title>Login</title>
        </Helmet>
        <AuthShell title='Welcome back' subtitle='Log in to your account'>
            {messageError.length > 0 ? <div className='alert alert-danger'>{messageError}</div> : null}
            {unverifiedEmail && <div className='alert alert-warning' role='alert'>
                <div className='fw-bold mb-1'><i className='fa-solid fa-envelope-circle-check me-2'></i>Verify your email first</div>
                <div className='small mb-2'>We sent a confirmation link to <strong>{unverifiedEmail}</strong>. Open it, then log in again. Check the spam folder too.</div>
                <button type='button' className='btn btn-sm btn-outline-dark' onClick={resend} disabled={resending}>
                    {resending ? 'Sending…' : 'Resend confirmation e-mail'}
                </button>
            </div>}
            <form onSubmit={formik.handleSubmit} noValidate>
                <div className='mb-3'>
                    <label htmlFor='email' className='form-label small fw-semibold'>Email</label>
                    <input placeholder='you@example.com' onBlur={formik.handleBlur} className='form-control' onChange={formik.handleChange} value={formik.values.email} type='email' name='email' id='email' autoComplete='email' />
                    {err('email')}
                </div>
                <div className='mb-3'>
                    <label htmlFor='password' className='form-label small fw-semibold'>Password</label>
                    <PasswordInput placeholder='••••••••' onBlur={formik.handleBlur} className='form-control' onChange={formik.handleChange} value={formik.values.password} name='password' id='password' autoComplete='current-password' />
                    {err('password')}
                </div>
                <div className='d-flex align-items-center justify-content-between mt-4'>
                    <button disabled={isloading || !(formik.isValid && formik.dirty)} type='submit' className='btn bg-main px-4'>
                        {isloading ? <i className='fas fa-spinner fa-spin'></i> : 'Log in'}
                    </button>
                    <Link to={'/forgetPassword'} className='forget-password small'>Forgot password?</Link>
                </div>
                <p className='text-muted small mt-4 mb-0'>New here? <Link to='/register' className='text-main fw-semibold'>Create an account</Link></p>
            </form>
        </AuthShell>
    </>
}

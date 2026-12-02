import React, { useContext, useEffect, useState } from 'react'
import { userContext } from '../../Context/UserContext'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

export default function UserProfile() {
    let { getUserData, deleteAccount } = useContext(userContext)
    let [user, setuser] = useState(null)
    let [isloading, setisloading] = useState(false)
    let navigate = useNavigate()


    async function getData() {
        setisloading(true)
        let response = await getUserData()

        if (response.data.success) {
            setuser(response.data.data)
            setisloading(false)
        } else {
            navigate('/')
        }
    }

    async function deleteUser() {
        if (!window.confirm('Delete your account permanently? This cannot be undone.')) return
        try {

            setisloading(true)
            let response = await deleteAccount()
            setisloading(false)
            if (response.data.success) {
                setuser(null)
                toast.success(response.data.message, {
                    duration: 2000,
                    style: {
                        fontSize: 15
                    },
                    className: 'toast-success',
                })
                navigate('/register')
            } else {
                toast.success(response.data.message, {
                    duration: 2000,
                    style: {
                        fontSize: 15
                    },
                    className: 'toast-success',
                })
            }
        } catch (error) {
            console.log(error)
        }
    }

    useEffect(() => {
        getData()
    }, [])

    const rows = [
        ['Name', user?.username],
        ['Email', user?.email],
        ['Phone', user?.phoneNumber],
        ['Age', user?.age],
        ['Address', user?.address],
    ]

    return <>
        {isloading ? <div className='text-center py-5'><i className='fas fa-spin fa-2x fa-spinner'></i></div> : <div className='mx-auto' style={{ maxWidth: 640 }}>
            <div className='card'>
                <div className='card-body p-4'>
                    <div className='d-flex align-items-center gap-3 mb-4'>
                        <div className='stat-card'><div className='icon' style={{ width: 56, height: 56, fontSize: 22 }}><i className='fa-solid fa-user'></i></div></div>
                        <div>
                            <h1 className='h4 fw-bolder m-0'>{user?.username}</h1>
                            <span className='status-badge'>{user?.role}</span>
                        </div>
                    </div>
                    {rows.map(([label, value]) => <div key={label} className='d-flex justify-content-between py-3 border-bottom'>
                        <span className='text-muted'>{label}</span>
                        <span className='fw-semibold text-end'>{value}</span>
                    </div>)}
                    <div className='d-flex flex-wrap gap-2 mt-4'>
                        <Link className='btn bg-main' to={'/update'}>Update data</Link>
                        <Link className='btn bg-outline-main' to={'/changePassword'}>Change password</Link>
                        <button onClick={deleteUser} className='btn btn-outline-danger ms-auto'>Delete account</button>
                    </div>
                </div>
            </div>
        </div>}
    </>
}

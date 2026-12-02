import React from 'react'
import image from '../../assets/images/pexels-asphotograpy-230544.jpg'

// Shared two-column layout for the login / register pages.
export default function AuthShell({ title, subtitle, children }) {
    return <div className="row align-items-center g-5 py-lg-4">
        <div className="col-lg-6 d-none d-lg-block">
            <img src={image} className="w-100 login-image" style={{ maxHeight: 520, objectFit: 'cover' }} alt="" />
        </div>
        <div className="col-lg-5 offset-lg-0 mx-auto w-100" style={{ maxWidth: 460 }}>
            <h1 className="h2 fw-bolder mb-1">{title}</h1>
            <p className="text-muted mb-4">{subtitle}</p>
            {children}
        </div>
    </div>
}

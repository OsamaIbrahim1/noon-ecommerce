import React, { useState } from 'react'

// Password field with an eye button that shows / hides the text. Accepts every normal <input> prop.
export default function PasswordInput({ className = 'form-control', ...props }) {
    const [visible, setVisible] = useState(false)
    return <div className="position-relative">
        <input {...props} type={visible ? 'text' : 'password'} className={className} style={{ paddingRight: 44 }} />
        <button
            type="button"
            tabIndex={-1}
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            className="btn btn-link position-absolute top-50 end-0 translate-middle-y text-muted px-3"
            style={{ textDecoration: 'none' }}
        >
            <i className={visible ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye'}></i>
        </button>
    </div>
}

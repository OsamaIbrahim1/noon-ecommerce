import React from 'react'
import { Link } from 'react-router-dom'
import FeaturedProducts from '../FeaturedProducts/FeaturedProducts'
import { Helmet } from 'react-helmet';
import SliderCategory from '../SliderCategory/SliderCategory';

export default function Home() {
    return <>
        <Helmet>
            <title>Home</title>
        </Helmet>

        <section className="hero">
            <h1>Everything you need,<br />delivered to your door.</h1>
            <p className="mt-3 mb-4">Shop the latest products with secure online payment or pay on delivery.</p>
            <Link to="/products" className="btn">Shop now <i className="fa-solid fa-arrow-right ms-2"></i></Link>
        </section>

        <SliderCategory />

        <FeaturedProducts />

    </>
}

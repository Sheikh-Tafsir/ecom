import { useEffect, useState } from 'react';
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.jsx";
import { Input } from "@/components/ui/input.jsx";
import { toastify } from '@/common/toastify.js';
import { TOAST_TYPE } from '@/constants/app.constants';
import { APP_NAME } from '@/utils/Utils';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Footer = () => {
  const [email, setEmail] = useState("");

  useEffect(() => {
    const componentSlide = () => {
      const sectionId = window.location.hash.substring(1);

      // Check if the section ID exists and corresponds to an element on the page
      if (sectionId) {
        const targetSection = document.getElementById(sectionId);

        // Scroll to the target section smoothly
        if (targetSection) {
          targetSection.scrollIntoView({
            behavior: 'auto'
          });
        }
      }
    };

    const timer = setTimeout(() => {
      componentSlide();
    }, 150);

    return () => clearTimeout(timer);
  }, []);

  const handleSubscribe = (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim();

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      toastify(TOAST_TYPE.ERROR, "Please enter a valid email address");
      return;
    }

    toastify(TOAST_TYPE.SUCCESS, "Subscribed to our newsletter!");
    setEmail("");
  };

  return (
    <footer className="text-slate-300 bg-slate-900 border-t border-slate-800">
      <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="mb-4 md:mb-0">
            <div className="flex items-center mb-4">
              <img src="/navbar/icon3.png" className="h-10 w-10" alt="logo" />
              <p className="text-white my-auto ml-2.5 text-lg font-semibold">{APP_NAME}</p>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Quality products, transparent pricing, and reliable doorstep delivery for your everyday shopping.
            </p>
          </div>
          <div>
            <h3 className="text-lg font-semibold mb-4 text-white">Shop &amp; Account</h3>
            <div className="space-y-2 flex flex-col text-sm">
              <Link to="/products" className="hover:text-white transition-colors">
                All Products
              </Link>
              <Link to="/blogs" className="hover:text-white transition-colors">
                Blogs
              </Link>
              <Link to="/orders" className="hover:text-white transition-colors">
                My Orders
              </Link>
              <Link to="/wishlist" className="hover:text-white transition-colors">
                Wishlist
              </Link>
              <Link to="/chats" className="hover:text-white transition-colors">
                Support Chat
              </Link>
            </div>
          </div>
          <div>
            <h3 className="text-lg font-semibold mb-4 text-white">Company &amp; Policies</h3>
            <div className="space-y-2 flex flex-col text-sm">
              <Link to="/" className="hover:text-white transition-colors">
                Home
              </Link>
              <Link to="/about" className="hover:text-white transition-colors">
                About Us
              </Link>
              <Link to="/privacy" className="hover:text-white transition-colors">
                Privacy Policy
              </Link>
              <Link to="/terms" className="hover:text-white transition-colors">
                Terms &amp; Conditions
              </Link>
            </div>
          </div>
          <div>
            <h3 className="text-sm font-semibold mb-4 text-white">Newsletter</h3>
            <p className="text-sm mb-4 text-slate-400">Stay informed on new arrivals, curated guides, and seasonal offers.</p>
            <form onSubmit={handleSubscribe} noValidate className="flex flex-col sm:flex-row gap-2">
              <Input
                type="email"
                aria-label="Newsletter email"
                placeholder="Enter your email"
                className="bg-slate-800 text-white placeholder:text-slate-400 border-slate-700 focus:border-blue-500"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button
                type="submit"
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium shrink-0"
              >
                Subscribe
              </Button>
            </form>
          </div>
        </div>
        <div className="border-t border-slate-800 mt-8 pt-8 text-sm text-center text-slate-400">
          <p>&copy; {new Date().getFullYear()} {APP_NAME}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

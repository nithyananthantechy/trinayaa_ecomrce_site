import React from "react";
import { useLocation } from "wouter";
import { ArrowRight, X } from "lucide-react";
import BrandMark from "./BrandMark";

interface MobileNavDrawerProps {
  open: boolean;
  onClose: () => void;
  isAdmin?: boolean;
}

export default function MobileNavDrawer({ open, onClose, isAdmin = false }: MobileNavDrawerProps) {
  const [, setLocation] = useLocation();
  if (!open) return null;

  const navigate = (path: string) => {
    onClose();
    setLocation(path);
  };

  return (
    <div className="mobile-menu-shell">
      <button className="drawer-overlay" onClick={onClose} aria-label="Close menu" />
      <aside className="mobile-menu" aria-label="Mobile navigation">
        <div className="mobile-menu-head">
          <BrandMark />
          <button className="close-button" onClick={onClose} aria-label="Close navigation menu">
            <X size={20} />
          </button>
        </div>
        <nav>
          <button onClick={() => navigate("/")}>Home <ArrowRight size={16} /></button>
          <button onClick={() => navigate("/products")}>Products <ArrowRight size={16} /></button>
          <button onClick={() => navigate("/account")}>My Account (Orders &amp; Helpdesk) <ArrowRight size={16} /></button>
          <button onClick={() => navigate("/bulk-enquiry")}>Bulk / Wholesale <ArrowRight size={16} /></button>
          <button onClick={() => navigate("/product-enquiry")}>New Product Enquiry <ArrowRight size={16} /></button>
          <button onClick={() => navigate("/certificates")}>Certificates &amp; Purity <ArrowRight size={16} /></button>
          <button onClick={() => navigate("/about")}>About <ArrowRight size={16} /></button>
          <button onClick={() => navigate("/contact")}>Contact <ArrowRight size={16} /></button>
          <button onClick={() => navigate("/track-order")}>Track Order <ArrowRight size={16} /></button>
          {isAdmin && (
            <button onClick={() => navigate("/admin")} className="font-bold text-[#123D28]">
              Admin Console <ArrowRight size={16} />
            </button>
          )}
        </nav>
        <div className="mobile-menu-foot">
          <span>support@trinayaa.in</span>
          <span>Pan India delivery</span>
        </div>
      </aside>
    </div>
  );
}

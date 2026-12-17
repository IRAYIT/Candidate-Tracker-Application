import React, { useEffect } from 'react';
import VendorApplicationForm from '../components/VendorApplicationForm';
import './ApplicationPage.css';

// Public page on the one default vendor link: /vendor/apply (no login needed)
function VendorApplicationPage() {
  useEffect(() => {
    document.title = 'Vendor Submission | Candidate Tracker';
  }, []);

  return (
    <div className="ap-page">
      <div className="ap-blob ap-blob--1" />
      <div className="ap-blob ap-blob--2" />
      <div className="ap-container">
        <header className="ap-header">
          <span className="ap-header__brand">I-Ray IT Solutions</span>
        </header>

        <VendorApplicationForm />

        <footer className="ap-footer">
          <p>© {new Date().getFullYear()} I-Ray IT Solutions · Candidate Tracker</p>
        </footer>
      </div>
    </div>
  );
}

export default VendorApplicationPage;
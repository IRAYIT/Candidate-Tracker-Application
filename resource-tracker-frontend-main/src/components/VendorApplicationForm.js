import React, { useState, useEffect } from 'react';
import { Field, SkillTagInput, LanguageInput } from './ApplicationForm';
import './ApplicationForm.css';

const BASE_URL = 'https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net';

const PHONE_COUNTRIES = [
  { code: '+91', flag: '🇮🇳', label: '+91' },
  { code: '+46', flag: '🇸🇪', label: '+46' },
  { code: '+1',  flag: '🇺🇸', label: '+1'  },
];

// Same digit rules as the normal application form
const PHONE_LENGTH_RULES = {
  '+91': { min: 10, max: 10 },
  '+46': { min: 9,  max: 9  },
  '+1':  { min: 10, max: 10 },
};

const NAME_REGEX = /^[A-Za-z][A-Za-z\s'-]*$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getInitialState = () => ({
  openingId: '',
  vendorName: '', vendorOrganization: '', vendorEmail: '',
  firstName: '', lastName: '', email: '',
  phone: '', phoneDialCode: '+91',
  alternatePhone: '', alternatePhoneDialCode: '+91',
  location: '', visaStatus: '',
  currentSalary: '', expectedSalary: '',
  experience: '', noticePeriod: '', employmentType: '',
  skills: '',
});

function checkPhone(value, dialCode, required, label) {
  const digits = (value || '').replace(/\D/g, '');
  if (!digits) return required ? `${label} is required.` : '';
  const rule = PHONE_LENGTH_RULES[dialCode] || { min: 7, max: 15 };
  if (digits.length < rule.min || digits.length > rule.max) {
    return rule.min === rule.max
      ? `Enter a valid ${rule.min}-digit phone number.`
      : `Enter a valid phone number (${rule.min}-${rule.max} digits).`;
  }
  return '';
}

function validateField(name, value, form) {
  switch (name) {
    case 'openingId':
      return value ? '' : 'Please select a job opening.';
    case 'vendorName':
    case 'firstName':
    case 'lastName': {
      const label = name === 'vendorName' ? 'Vendor name' : name === 'firstName' ? 'First name' : 'Last name';
      const t = (value || '').trim();
      if (!t) return `${label} is required.`;
      if (!NAME_REGEX.test(t)) return `${label} can only contain letters, spaces, hyphens and apostrophes.`;
      return '';
    }
    case 'vendorOrganization': {
      const t = (value || '').trim();
      if (!t) return 'Vendor organization name is required.';
      if (t.length > 150) return 'Organization name is too long.';
      return '';
    }
    case 'vendorEmail':
    case 'email': {
      const label = name === 'vendorEmail' ? 'Vendor email' : 'Email';
      if (!(value || '').trim()) return `${label} is required.`;
      if (!EMAIL_REGEX.test(value)) return 'Enter a valid email address.';
      return '';
    }
    case 'phone':
      return checkPhone(value, form.phoneDialCode, true, 'Mobile number');
      case 'alternatePhone':
        return checkPhone(value, form.alternatePhoneDialCode, true, 'Alternative mobile number');
    case 'location':
      return (value || '').trim() ? '' : 'Location is required.';
      case 'currentSalary':
        if (!value) return 'Current salary is required.';
      return /^\d+(\.\d{1,2})?$/.test(value) ? '' : 'Enter a valid numeric amount.';
    case 'expectedSalary':
      if (!value) return 'Expected salary is required.';
      if (!/^\d+(\.\d{1,2})?$/.test(value)) return 'Enter a valid numeric amount.';
      if (Number(value) <= 0) return 'Expected salary must be greater than 0.';
      return '';
    case 'experience': {
      if (value === '') return 'Experience is required.';
      const n = Number(value);
      if (Number.isNaN(n) || n < 0) return 'Experience cannot be negative.';
      if (n > 50) return 'Enter a realistic number of years (0-50).';
      return '';
    }
    case 'noticePeriod': {
      if (value === '') return 'Notice period is required.';
      const n = Number(value);
      if (!Number.isInteger(n) || n < 0) return 'Notice period must be a whole number of days.';
      if (n > 365) return 'Notice period seems too long (max 365 days).';
      return '';
    }
    case 'visaStatus':
      return value ? '' : 'Visa / work authorization is required.';
    case 'employmentType':
      return value ? '' : 'Employment type is required.';
    case 'skills':
      return (value || '').trim() ? '' : 'Please add at least one skill.';
    case 'languagesKnownField': {
      let list = [];
      try { list = JSON.parse(value) || []; } catch {}
      return list.length > 0 ? '' : 'Please add at least one language.';
    }
    default:
      return '';
  }
}

// Turns the backend's JSON error into a readable sentence
async function readError(response) {
  const text = await response.text();
  try {
    const data = JSON.parse(text);
    return data?.details?.[0] || data?.errorMessage || data?.message || text;
  } catch {
    return text;
  }
}

function VendorApplicationForm() {
  const [form, setForm]                     = useState(getInitialState);
  const [resume, setResume]                 = useState(null);
  const [languagesKnown, setLanguagesKnown] = useState('[]');
  const [errors, setErrors]                 = useState({});
  const [submitting, setSubmitting]         = useState(false);
  const [submitted, setSubmitted]           = useState(false);
  const [serverError, setServerError]       = useState('');

  const [openings, setOpenings]             = useState([]);
  const [openingsLoading, setOpeningsLoading] = useState(true);
  const [openingsError, setOpeningsError]   = useState('');

  // Active openings for the dropdown at the top of the form
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`${BASE_URL}/api/public/vendor/openings`);
        if (!res.ok) throw new Error('Could not load the job openings.');
        const data = await res.json();
        if (!cancelled) setOpenings(Array.isArray(data) ? data : []);
      } catch (err) {
        if (!cancelled) setOpeningsError(err.message || 'Could not load the job openings.');
      } finally {
        if (!cancelled) setOpeningsLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  function handleChange(e) {
    const { name, value } = e.target;
    let next = value;

    if (name === 'vendorName' || name === 'firstName' || name === 'lastName') {
      next = value.replace(/[^A-Za-z\s'-]/g, '');
    } else if (name === 'phone' || name === 'alternatePhone') {
      next = value.replace(/[^\d\s()-]/g, '');
    } else if (name === 'currentSalary' || name === 'expectedSalary') {
      next = value.replace(/[^\d.]/g, '');
      const parts = next.split('.');
      if (parts.length > 2) next = `${parts[0]}.${parts.slice(1).join('')}`;
    } else if (name === 'experience' || name === 'noticePeriod') {
      next = value.replace(/[^\d]/g, '');
    }

    const updated = { ...form, [name]: next };
    setForm(updated);

    if (errors[name] !== undefined) {
      setErrors((prev) => ({ ...prev, [name]: validateField(name, next, updated) }));
    }
  }

  function handleBlur(e) {
    const { name, value } = e.target;
    setErrors((prev) => ({ ...prev, [name]: validateField(name, value, form) }));
  }

  function handleResumeChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    const allowed = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    if (!allowed.includes(file.type)) {
      setErrors((prev) => ({ ...prev, resume: 'Only PDF, DOC, or DOCX files allowed.' }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, resume: 'File size must be under 5 MB.' }));
      return;
    }
    setResume(file);
    setErrors((prev) => ({ ...prev, resume: '' }));
  }

  function validate() {
    const fields = [
      'openingId', 'vendorName', 'vendorOrganization', 'vendorEmail',
      'firstName', 'lastName', 'email', 'phone', 'alternatePhone', 'location',
      'currentSalary', 'expectedSalary', 'experience', 'noticePeriod',
      'visaStatus', 'employmentType', 'skills',
    ];
    const e = {};
    fields.forEach((f) => {
      const message = validateField(f, form[f], form);
      if (message) e[f] = message;
    });
    const languagesMessage = validateField('languagesKnownField', languagesKnown, form);
    if (languagesMessage) e.languagesKnownField = languagesMessage;
    if (!resume) e.resume = 'Please upload the candidate resume.';
    return e;
  }

  async function handleSubmit(ev) {
    ev.preventDefault();
    setServerError('');

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    let parsedLanguages = [];
    try { parsedLanguages = JSON.parse(languagesKnown) || []; } catch {}
    const languagesString = parsedLanguages
      .map((l) => `${l.language} (${l.proficiency})`)
      .join(', ');

    const payload = JSON.stringify({
      openingId:          Number(form.openingId),
      vendorName:         form.vendorName.trim(),
      vendorOrganization: form.vendorOrganization.trim(),
      vendorEmail:        form.vendorEmail.trim(),
      firstName:          form.firstName.trim(),
      lastName:           form.lastName.trim(),
      email:              form.email.trim(),
      phone:              `${form.phoneDialCode} ${form.phone}`,
      alternatePhone:     form.alternatePhone.trim()
                            ? `${form.alternatePhoneDialCode} ${form.alternatePhone}`
                            : null,
      location:           form.location.trim(),
      visaStatus:         form.visaStatus,
      currentSalary:      form.currentSalary,
      expectedSalary:     form.expectedSalary,
      experience:         Number(form.experience),
      noticePeriod:       Number(form.noticePeriod),
      employmentType:     form.employmentType,
      skills:             form.skills,
      languagesKnown:     languagesString,
    });

    const formData = new FormData();
    formData.append('payload', payload);
    formData.append('cv', resume);

    try {
      setSubmitting(true);
      const response = await fetch(`${BASE_URL}/api/public/vendor/apply`, {
        method: 'POST',
        body: formData,
      });
      if (!response.ok) {
        throw new Error((await readError(response)) || `Submission failed (status ${response.status})`);
      }
      setSubmitted(true);
    } catch (err) {
      setServerError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  // Vendors usually submit several candidates, so keep the opening and vendor details
  function submitAnother() {
    setForm((prev) => ({
      ...getInitialState(),
      openingId: prev.openingId,
      vendorName: prev.vendorName,
      vendorOrganization: prev.vendorOrganization,
      vendorEmail: prev.vendorEmail,
    }));
    setResume(null);
    setLanguagesKnown('[]');
    setErrors({});
    setServerError('');
    setSubmitted(false);
  }

  if (submitted) {
    return (
      <div className="af-success">
        <div className="af-success__icon">✓</div>
        <h2>Candidate Submitted!</h2>
        <p>
          Thank you, <strong>{form.vendorName}</strong>. The profile of <strong>{form.firstName} {form.lastName}</strong> has been shared with our hiring team.
        </p>
        <button type="button" className="af-submit-btn" style={{ margin: '8px 0 0', width: 'auto' }}
                onClick={submitAnother}>
          Submit another candidate
        </button>
      </div>
    );
  }

  const dialSelectStyle = {
    border: 'none', outline: 'none', background: '#f8fafc', padding: '0 8px',
    borderRight: '1px solid #e2e8f0', fontSize: '0.9rem', cursor: 'pointer',
  };
  const inrBoxStyle = {
    background: '#f8fafc', padding: '0 12px', borderRight: '1px solid #e2e8f0',
    fontSize: '0.9rem', color: '#374151', display: 'flex', alignItems: 'center',
  };

  return (
    <form className="af-form" onSubmit={handleSubmit} noValidate>

      <div className="af-form__header">
        <h2 className="af-form__title">Submit a Candidate</h2>
        <p className="af-form__subtitle">Fields marked <span style={{ color: '#4f8ef7' }}>*</span> are required.</p>
      </div>

      {/* ── Select Opening (top of the form) ── */}
      <div className="af-section-title">Select Opening</div>
      <Field label="Job Opening" required error={errors.openingId}
             hint={openingsError ? undefined : (!openingsLoading && openings.length === 0 ? 'There are no active openings right now.' : undefined)}>
        <select className={`af-input ${errors.openingId ? 'af-input--error' : ''}`}
                name="openingId" value={form.openingId}
                onChange={handleChange} onBlur={handleBlur}
                disabled={openingsLoading}>
          <option value="">{openingsLoading ? 'Loading openings…' : 'Select an active opening'}</option>
          {openings.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}{o.location ? ` — ${o.location}` : ''}
            </option>
          ))}
        </select>
        {openingsError && <span className="af-error-msg">● {openingsError}</span>}
      </Field>

      {/* ── Vendor Details ── */}
      <div className="af-section-title">Vendor Details</div>
      <div className="af-grid">
        <Field label="Vendor Name" required error={errors.vendorName}>
          <input className={`af-input ${errors.vendorName ? 'af-input--error' : ''}`}
            type="text" name="vendorName" value={form.vendorName}
            onChange={handleChange} onBlur={handleBlur} placeholder="e.g. Anil Sharma" />
        </Field>

        <Field label="Vendor Organization Name" required error={errors.vendorOrganization}>
          <input className={`af-input ${errors.vendorOrganization ? 'af-input--error' : ''}`}
            type="text" name="vendorOrganization" value={form.vendorOrganization}
            maxLength={150} onChange={handleChange} onBlur={handleBlur} placeholder="e.g. TalentBridge Consulting" />
        </Field>

        <Field label="Vendor Email" required error={errors.vendorEmail}>
          <input className={`af-input ${errors.vendorEmail ? 'af-input--error' : ''}`}
            type="email" name="vendorEmail" value={form.vendorEmail}
            onChange={handleChange} onBlur={handleBlur} placeholder="you@vendor.com" />
        </Field>
      </div>

      {/* ── Candidate Details ── */}
      <div className="af-section-title">Candidate Details</div>
      <div className="af-grid">

        <Field label="First Name" required error={errors.firstName}>
          <input className={`af-input ${errors.firstName ? 'af-input--error' : ''}`}
            type="text" name="firstName" value={form.firstName}
            onChange={handleChange} onBlur={handleBlur} placeholder="e.g. Ravi" />
        </Field>

        <Field label="Last Name" required error={errors.lastName}>
          <input className={`af-input ${errors.lastName ? 'af-input--error' : ''}`}
            type="text" name="lastName" value={form.lastName}
            onChange={handleChange} onBlur={handleBlur} placeholder="e.g. Kumar" />
        </Field>

        <Field label="Email Address" required error={errors.email}>
          <input className={`af-input ${errors.email ? 'af-input--error' : ''}`}
            type="email" name="email" value={form.email}
            onChange={handleChange} onBlur={handleBlur} placeholder="candidate@example.com" />
        </Field>

        <Field label="Mobile Number" required error={errors.phone}>
          <div style={{ display: 'flex', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}
               className={errors.phone ? 'af-input--error' : ''}>
            <select name="phoneDialCode" value={form.phoneDialCode} onChange={handleChange} style={dialSelectStyle}>
              {PHONE_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>{c.flag} {c.label}</option>
              ))}
            </select>
            <input className="af-input" style={{ border: 'none', borderRadius: 0, flex: 1 }}
              type="tel" name="phone" value={form.phone}
              onChange={handleChange} onBlur={handleBlur} placeholder="98765 43210" />
          </div>
        </Field>

        <Field label="Alternative Mobile Number" required error={errors.alternatePhone}>
          <div style={{ display: 'flex', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}
               className={errors.alternatePhone ? 'af-input--error' : ''}>
            <select name="alternatePhoneDialCode" value={form.alternatePhoneDialCode} onChange={handleChange} style={dialSelectStyle}>
              {PHONE_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>{c.flag} {c.label}</option>
              ))}
            </select>
            <input className="af-input" style={{ border: 'none', borderRadius: 0, flex: 1 }}
              type="tel" name="alternatePhone" value={form.alternatePhone}
              onChange={handleChange} onBlur={handleBlur} placeholder="98765 43210" />
          </div>
        </Field>

        <Field label="Current Location" required error={errors.location}>
          <input className={`af-input ${errors.location ? 'af-input--error' : ''}`}
            type="text" name="location" value={form.location}
            onChange={handleChange} onBlur={handleBlur} placeholder="e.g. Hyderabad" />
        </Field>

        <Field label="Visa / Work Authorization" required error={errors.visaStatus}>
          <select className={`af-input ${errors.visaStatus ? 'af-input--error' : ''}`} name="visaStatus" value={form.visaStatus} onChange={handleChange} onBlur={handleBlur}>
            <option value="">Select visa status</option>
            {['Citizen', 'Permanent Resident', 'H1B', 'L1', 'OPT / CPT', 'Other'].map((v) =>
              <option key={v} value={v}>{v}</option>)}
          </select>
        </Field>

        <Field label="Current Salary" required error={errors.currentSalary}>
          <div style={{ display: 'flex', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}
              className={errors.currentSalary ? 'af-input--error' : ''}>
            <span style={inrBoxStyle}>₹ INR</span>
            <input className="af-input" style={{ border: 'none', borderRadius: 0, flex: 1 }}
              type="text" inputMode="decimal" name="currentSalary" value={form.currentSalary}
              onChange={handleChange} onBlur={handleBlur} placeholder="50000" />
          </div>
        </Field>

        <Field label="Expected Salary" required error={errors.expectedSalary}>
          <div style={{ display: 'flex', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}
               className={errors.expectedSalary ? 'af-input--error' : ''}>
            <span style={inrBoxStyle}>₹ INR</span>
            <input className="af-input" style={{ border: 'none', borderRadius: 0, flex: 1 }}
              type="text" inputMode="decimal" name="expectedSalary" value={form.expectedSalary}
              onChange={handleChange} onBlur={handleBlur} placeholder="50000" />
          </div>
        </Field>

        <Field label="Years of Experience" required error={errors.experience}>
          <input className={`af-input ${errors.experience ? 'af-input--error' : ''}`}
            type="number" name="experience" value={form.experience}
            onChange={handleChange} onBlur={handleBlur} placeholder="e.g. 3" min="0" max="50" />
        </Field>

        <Field label="Notice Period (days)" required error={errors.noticePeriod}>
          <input className={`af-input ${errors.noticePeriod ? 'af-input--error' : ''}`}
            type="number" name="noticePeriod" value={form.noticePeriod}
            onChange={handleChange} onBlur={handleBlur} placeholder="e.g. 30" min="0" max="365" />
        </Field>

        <Field label="Employment Type" required error={errors.employmentType}>
          <select className={`af-input ${errors.employmentType ? 'af-input--error' : ''}`} name="employmentType" value={form.employmentType} onChange={handleChange} onBlur={handleBlur}>
            <option value="">Select type</option>
            {['Full-Time', 'Part-Time', 'Freelancing', 'Consultant', 'Internship'].map((t) =>
              <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>

        <Field label="Skills" required error={errors.skills} hint="Search and select skills">
          <SkillTagInput
            value={form.skills}
            onChange={(val) => {
              setForm((prev) => ({ ...prev, skills: val }));
              if (errors.skills) setErrors((prev) => ({ ...prev, skills: '' }));
            }}
            error={errors.skills}
          />
        </Field>

        <Field label="Languages Known" required error={errors.languagesKnownField} hint="Add a language, then select proficiency">
          <LanguageInput
            value={languagesKnown}
            onChange={(val) => {
              setLanguagesKnown(val);
              if (errors.languagesKnownField) setErrors((prev) => ({ ...prev, languagesKnownField: '' }));
            }}
            error={errors.languagesKnownField}
          />
        </Field>

      </div>

      {/* ── Document (resume only) ── */}
      <div className="af-section-title">Document</div>

      <Field label="Resume / CV" required error={errors.resume} hint="PDF, DOC or DOCX · Max 5MB">
        <label className={`af-file-label ${resume ? 'af-file-label--has-file' : ''} ${errors.resume ? 'af-file-label--error' : ''}`}>
          <span style={{ fontSize: '1.4rem' }}>{resume ? '📄' : '⬆️'}</span>
          <div style={{ flex: 1 }}>
            <span className="af-file-text">{resume ? resume.name : 'Click to upload the candidate resume'}</span>
            {resume && <span style={{ display: 'block', fontSize: '0.72rem', color: '#38e8c5' }}>{(resume.size / 1024).toFixed(0)} KB</span>}
          </div>
          <input type="file" accept=".pdf,.doc,.docx" onChange={handleResumeChange} style={{ display: 'none' }} />
        </label>
      </Field>

      {serverError && <div className="af-server-error">⚠ {serverError}</div>}

      <button type="submit" className="af-submit-btn" disabled={submitting}>
        {submitting ? '⏳ Submitting…' : 'Submit Candidate →'}
      </button>

    </form>
  );
}

export default VendorApplicationForm;
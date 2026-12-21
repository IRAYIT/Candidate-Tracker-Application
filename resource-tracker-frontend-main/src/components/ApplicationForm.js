import React, { useState, useRef, useEffect, useCallback } from 'react';
import { submitApplication } from '../api/jobApi';
import './ApplicationForm.css';

// ── Locale config per country ─────────────────────────────────────────────────
const LOCALE_CONFIG = {
  IN: {
    firstNamePlaceholder:  'e.g. Ravi',
    lastNamePlaceholder:   'e.g. Kumar',
    emailPlaceholder:      'you@example.com',
    phonePlaceholder:      '98765 43210',
    locationPlaceholder:   'e.g. Hyderabad',
    salaryPlaceholder:     '50000',
    experiencePlaceholder: 'e.g. 3',
    noticePlaceholder:     'e.g. 30',
    defaultDialCode:       '+91',
    defaultCurrency:       '₹',
  },
  SE: {
    firstNamePlaceholder:  'e.g. Erik',
    lastNamePlaceholder:   'e.g. Lindqvist',
    emailPlaceholder:      'you@example.se',
    phonePlaceholder:      '70 123 45 67',
    locationPlaceholder:   'e.g. Stockholm',
    salaryPlaceholder:     '40000',
    experiencePlaceholder: 'e.g. 3',
    noticePlaceholder:     'e.g. 30',
    defaultDialCode:       '+46',
    defaultCurrency:       'kr',
  },
  US: {
    firstNamePlaceholder:  'e.g. James',
    lastNamePlaceholder:   'e.g. Carter',
    emailPlaceholder:      'you@example.com',
    phonePlaceholder:      '(555) 123-4567',
    locationPlaceholder:   'e.g. New York, NY',
    salaryPlaceholder:     '80000',
    experiencePlaceholder: 'e.g. 3',
    noticePlaceholder:     'e.g. 14',
    defaultDialCode:       '+1',
    defaultCurrency:       '$',
  },
};

// Expected digit count for a valid phone number, keyed by dial code.
// Sweden (+46, I-Ray IT Solutions AB) requires exactly 9 digits;
// all other locations require exactly 10.
const PHONE_LENGTH_RULES = {
  '+91': { min: 10, max: 10 },
  '+46': { min: 9,  max: 9  },
  '+1':  { min: 10, max: 10 },
};

// Letters, spaces, hyphens and apostrophes only (e.g. "Anne-Marie", "O'Brien").
// Must start with a letter so a lone space/hyphen can't pass as a name.
const NAME_REGEX = /^[A-Za-z][A-Za-z\s'-]*$/;

const MAX_ADDITIONAL_DOCS = 5;

const getInitialState = (country = 'IN') => {
  const locale = LOCALE_CONFIG[country] || LOCALE_CONFIG.IN;
  return {
    firstName: '', lastName: '', email: '', phone: '',
    location: '', experience: '', currentSalary: '', expectedSalary: '',
    skills: '',
    noticePeriod: '', visaStatus: '',
    applicationStatus: 'APPLIED', employmentType: '', source: '', referralEmployeeId: '',
    phoneDialCode:          locale.defaultDialCode,
    expectedSalaryCurrency: locale.defaultCurrency,
    currentSalaryCurrency:  locale.defaultCurrency,
  };
};

const PHONE_COUNTRIES = [
  { code: '+91', flag: '🇮🇳', label: '+91' },
  { code: '+46', flag: '🇸🇪', label: '+46' },
  { code: '+1',  flag: '🇺🇸', label: '+1'  },
];

const CURRENCIES = [
  { symbol: '₹',  label: '₹ INR' },
  { symbol: 'kr', label: 'kr SEK' },
  { symbol: '$',  label: '$ USD'  },
];

const SKILL_OPTIONS = [
  "Java", "Spring Boot", "Spring MVC", "Spring Security", "Spring Cloud",
  "Hibernate", "JPA", "JDBC", "Maven", "Gradle", "JUnit", "Mockito",
  "Microservices", "REST API", "SOAP", "Apache Kafka", "RabbitMQ",
  "C#", ".NET", "ASP.NET", "ASP.NET Core", "Entity Framework", "LINQ",
  "WPF", "WCF", "Blazor", "NUnit", "SignalR",
  "JavaScript", "TypeScript", "React", "Angular", "Vue.js", "Next.js",
  "Nuxt.js", "Redux", "MobX", "HTML", "CSS", "Sass", "Tailwind CSS",
  "Bootstrap", "Material UI", "Ant Design", "jQuery", "Webpack", "Vite",
  "Node.js", "Express.js", "NestJS", "FastAPI", "Django", "Flask",
  "Python", "Ruby on Rails", "PHP", "Laravel", "Go", "Golang",
  "Rust", "Kotlin", "Scala", "Groovy",
  "Android", "iOS", "Swift", "Objective-C", "React Native", "Flutter",
  "Dart", "Xamarin", "Ionic",
  "SQL", "MySQL", "PostgreSQL", "SQL Server", "Oracle", "SQLite",
  "MongoDB", "Redis", "Elasticsearch", "Cassandra", "DynamoDB",
  "Firebase", "Neo4j", "CouchDB", "MariaDB",
  "AWS", "Azure", "GCP", "Docker", "Kubernetes", "Terraform",
  "Ansible", "Jenkins", "GitHub Actions", "GitLab CI/CD", "CI/CD",
  "Linux", "Bash", "Shell Scripting", "Nginx", "Apache",
  "Selenium", "TestNG", "Cypress", "Playwright", "Jest",
  "Postman", "Swagger", "JMeter", "LoadRunner", "Appium",
  "Manual Testing", "Automation Testing", "Performance Testing", "API Testing", "UAT",
  "Machine Learning", "Deep Learning", "TensorFlow", "PyTorch",
  "Scikit-learn", "Pandas", "NumPy", "Power BI", "Tableau",
  "Data Analysis", "Data Science", "Big Data", "Apache Spark",
  "Hadoop", "Hive", "Airflow", "dbt",
  "Git", "GitHub", "GitLab", "Bitbucket", "JIRA", "Confluence",
  "Agile", "Scrum", "Kanban", "GraphQL", "gRPC",
  "WebSockets", "OAuth", "JWT", "Design Patterns", "System Design",
];

const LANGUAGE_OPTIONS = [
  "English", "Hindi", "Tamil", "Telugu", "Kannada", "Malayalam", "Marathi",
  "Bengali", "Gujarati", "Punjabi", "Urdu", "Odia", "Swedish", "German",
  "French", "Spanish", "Portuguese", "Italian", "Dutch", "Russian",
  "Chinese (Mandarin)", "Chinese (Cantonese)", "Japanese", "Korean",
  "Arabic", "Turkish", "Polish", "Czech", "Romanian", "Hungarian",
];

const PROFICIENCY_LEVELS = [
  { value: 'Native',       label: 'Native or Bilingual' },
  { value: 'Fluent',       label: 'Fluent' },
  { value: 'Professional', label: 'Professional Working' },
  { value: 'Basic',        label: 'Basic' },
  { value: 'Beginner',     label: 'Beginner' },
];

// ── Field-level validation ─────────────────────────────────────────────────────
// Shared by real-time (onBlur) checks and the final submit-time check, so the
// two never drift out of sync with each other.
function validateField(name, value, form) {
  switch (name) {
    case 'firstName':
    case 'lastName': {
      const label = name === 'firstName' ? 'First name' : 'Last name';
      const trimmed = value.trim();
      if (!trimmed) return `${label} is required.`;
      if (!NAME_REGEX.test(trimmed)) return `${label} can only contain letters, spaces, hyphens and apostrophes.`;
      return '';
    }
    case 'email': {
      if (!value.trim()) return 'Email is required.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email address.';
      return '';
    }
    case 'phone': {
      const digits = value.replace(/\D/g, '');
      if (!digits) return 'Phone number is required.';
      const rule = PHONE_LENGTH_RULES[form.phoneDialCode] || { min: 7, max: 15 };
      if (digits.length < rule.min || digits.length > rule.max) {
        return rule.min === rule.max
          ? `Enter a valid ${rule.min}-digit phone number.`
          : `Enter a valid phone number (${rule.min}-${rule.max} digits).`;
      }
      return '';
    }
    case 'location': {
      if (!value.trim()) return 'Location is required.';
      return '';
    }
    case 'currentSalary': {
      if (!value) return 'Current salary is required.';
      if (!/^\d+(\.\d{1,2})?$/.test(value)) return 'Enter a valid numeric amount.';
      return '';
    }
    case 'expectedSalary': {
      if (!value) return 'Expected salary is required.';
      if (!/^\d+(\.\d{1,2})?$/.test(value)) return 'Enter a valid numeric amount.';
      if (Number(value) <= 0) return 'Expected salary must be greater than 0.';
      return '';
    }
    case 'experience': {
      if (value === '') return 'Experience is required.';
      const num = Number(value);
      if (Number.isNaN(num) || num < 0) return 'Experience cannot be negative.';
      if (num > 50) return 'Enter a realistic number of years (0-50).';
      return '';
    }
    case 'noticePeriod': {
      if (value === '') return 'Notice period is required.';
      const num = Number(value);
      if (!Number.isInteger(num) || num < 0) return 'Notice period must be a whole number of days.';
      if (num > 365) return 'Notice period seems too long (max 365 days).';
      return '';
    }
    case 'referralEmployeeId': {
      if (form.source !== 'Referral') return '';
      const v = (value || '').trim();
      if (!v) return 'Employee ID is required for referrals.';
      if (!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,29}$/.test(v)) return 'Enter a valid Employee ID (letters, numbers, - . _ /).';
      return '';
    }
    case 'visaStatus': {
      if (!value) return 'Visa / work authorization is required.';
      return '';
    }
    case 'employmentType': {
      if (!value) return 'Employment type is required.';
      return '';
    }
    case 'source': {
      if (!value) return 'Please select how you heard about us.';
      return '';
    }
    case 'skills': {
      if (!value || !value.trim()) return 'Please add at least one skill.';
      return '';
    }
    case 'languagesKnownField': {
      let list = [];
      try { list = JSON.parse(value) || []; } catch {}
      if (list.length === 0) return 'Please add at least one language.';
      return '';
    }
    default:
      return '';
  }
}

// ── LanguageInput ─────────────────────────────────────────────────────────────
export function LanguageInput({ value, onChange, error }) {
  const [entries, setEntries] = useState(() => {
    try { return JSON.parse(value) || []; } catch { return []; }
  });
  const [inputValue, setInputValue]             = useState('');
  const [showDropdown, setShowDropdown]         = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const inputRef     = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    onChange(JSON.stringify(entries));
  }, [entries]);

  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShowDropdown(false);
        setHighlightedIndex(-1);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selectedLanguages = entries.map(e => e.language);

  const filteredOptions = LANGUAGE_OPTIONS.filter(
    lang =>
      lang.toLowerCase().includes(inputValue.toLowerCase()) &&
      !selectedLanguages.includes(lang)
  );

  const showOtherOption =
    inputValue.trim().length > 0 &&
    !LANGUAGE_OPTIONS.some(l => l.toLowerCase() === inputValue.trim().toLowerCase()) &&
    !selectedLanguages.includes(inputValue.trim());

  const allOptions = showOtherOption
    ? [...filteredOptions, '__OTHER__']
    : filteredOptions;

  const addLanguage = (lang) => {
    if (!selectedLanguages.includes(lang)) {
      setEntries(prev => [...prev, { language: lang, proficiency: '' }]);
    }
    setInputValue('');
    setShowDropdown(false);
    setHighlightedIndex(-1);
    inputRef.current?.focus();
  };

  const removeEntry = (lang) => {
    setEntries(prev => prev.filter(e => e.language !== lang));
  };

  const updateProficiency = (lang, proficiency) => {
    setEntries(prev =>
      prev.map(e => e.language === lang ? { ...e, proficiency } : e)
    );
  };

  const handleKeyDown = (e) => {
    if (!showDropdown) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(i => (i + 1) % allOptions.length);
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(i => (i - 1 + allOptions.length) % allOptions.length);
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && allOptions[highlightedIndex]) {
        const sel = allOptions[highlightedIndex];
        addLanguage(sel === '__OTHER__' ? inputValue.trim() : sel);
      } else if (inputValue.trim()) {
        addLanguage(inputValue.trim());
      }
    }
    if (e.key === 'Escape') {
      setShowDropdown(false);
      setHighlightedIndex(-1);
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      {entries.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '10px' }}>
          {entries.map(({ language, proficiency }) => (
            <div key={language} style={{
              display: 'flex', alignItems: 'center', gap: '10px',
              background: proficiency ? '#f0f9ff' : '#fff7ed',
              border: `1px solid ${proficiency ? '#bae6fd' : '#fed7aa'}`,
              borderRadius: '8px', padding: '8px 12px',
            }}>
              <span style={{ flex: 1, fontSize: '0.88rem', fontWeight: '600', color: '#0369a1', minWidth: '80px' }}>
                {language}
              </span>
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
                {!proficiency && (
                  <span style={{ fontSize: '0.72rem', color: '#ea580c', fontStyle: 'italic', marginRight: '4px' }}>
                    Select proficiency:
                  </span>
                )}
                {PROFICIENCY_LEVELS.map(level => (
                  <button
                    key={level.value}
                    type="button"
                    onClick={() => updateProficiency(language, level.value)}
                    style={{
                      fontSize: '0.72rem', fontWeight: '600', padding: '3px 10px',
                      borderRadius: '999px',
                      border: proficiency === level.value ? '1.5px solid #0369a1' : '1px solid #cbd5e1',
                      background: proficiency === level.value ? '#0369a1' : 'white',
                      color: proficiency === level.value ? 'white' : '#64748b',
                      cursor: 'pointer', transition: 'all 0.15s',
                    }}
                  >
                    {level.value}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => removeEntry(language)}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: '#94a3b8', fontSize: '1.1rem', lineHeight: 1,
                  padding: '0 2px', flexShrink: 0,
                }}
                title="Remove language"
              >×</button>
            </div>
          ))}
        </div>
      )}

      <div
        className={`af-input ${error ? 'af-input--error' : ''}`}
        style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'text', minHeight: '42px', padding: '6px 10px' }}
        onClick={() => { setShowDropdown(true); inputRef.current?.focus(); }}
      >
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          placeholder="Search and add languages…"
          onChange={(e) => { setInputValue(e.target.value); setShowDropdown(true); setHighlightedIndex(-1); }}
          onFocus={() => setShowDropdown(true)}
          onKeyDown={handleKeyDown}
          style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: '0.9rem', flex: 1, minWidth: '120px' }}
        />
      </div>

      {showDropdown && allOptions.length > 0 && (
        <ul style={{
          position: 'absolute', zIndex: 50, width: '100%',
          background: 'white', border: '1px solid #e2e8f0',
          borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
          overflowY: 'auto', maxHeight: '180px', marginTop: '4px',
          padding: 0, listStyle: 'none',
        }}>
          {allOptions.map((lang, index) => (
            <li
              key={lang}
              onMouseDown={(e) => { e.preventDefault(); addLanguage(lang === '__OTHER__' ? inputValue.trim() : lang); }}
              onMouseEnter={() => setHighlightedIndex(index)}
              onMouseLeave={() => setHighlightedIndex(-1)}
              style={{
                padding: '8px 14px', fontSize: '0.88rem', cursor: 'pointer',
                color: lang === '__OTHER__' || highlightedIndex === index ? '#2563eb' : '#374151',
                background: highlightedIndex === index ? '#eff6ff' : 'white',
                fontWeight: lang === '__OTHER__' ? '600' : '400',
                borderTop: lang === '__OTHER__' ? '1px solid #f1f5f9' : 'none',
              }}
            >
              {lang === '__OTHER__' ? `+ Add "${inputValue.trim()}" as custom language` : lang}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── SkillTagInput ─────────────────────────────────────────────────────────────
export function SkillTagInput({ value, onChange, error }) {
  const [inputValue, setInputValue]             = useState('');
  const [showDropdown, setShowDropdown]         = useState(false);
  const [selectedSkills, setSelectedSkills]     = useState([]);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const inputRef     = useRef(null);
  const dropdownRef  = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (value && selectedSkills.length === 0) {
      const arr = value.split(',').map(s => s.trim()).filter(Boolean);
      setSelectedSkills(arr);
    }
  }, []);

  useEffect(() => {
    onChange(selectedSkills.join(', '));
  }, [selectedSkills]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShowDropdown(false);
        setHighlightedIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = SKILL_OPTIONS.filter(
    skill =>
      skill.toLowerCase().includes(inputValue.toLowerCase()) &&
      !selectedSkills.includes(skill)
  );

  const showOtherOption =
    inputValue.trim().length > 0 &&
    !SKILL_OPTIONS.some(s => s.toLowerCase() === inputValue.trim().toLowerCase()) &&
    !selectedSkills.includes(inputValue.trim());

  const allOptions = showOtherOption ? [...filteredOptions, '__OTHER__'] : filteredOptions;

  const addSkill = (skill) => {
    if (!selectedSkills.includes(skill)) {
      setSelectedSkills(prev => [...prev, skill]);
    }
    setInputValue('');
    setShowDropdown(false);
    setHighlightedIndex(-1);
    inputRef.current?.focus();
  };

  const removeSkill = (skill) => {
    setSelectedSkills(prev => prev.filter(s => s !== skill));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (highlightedIndex + 1) % allOptions.length;
      setHighlightedIndex(next);
      document.getElementById(`skill-option-${next}`)?.scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = (highlightedIndex - 1 + allOptions.length) % allOptions.length;
      setHighlightedIndex(prev);
      document.getElementById(`skill-option-${prev}`)?.scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && allOptions[highlightedIndex]) {
        const selected = allOptions[highlightedIndex];
        if (selected === '__OTHER__') addSkill(inputValue.trim());
        else addSkill(selected);
        setHighlightedIndex(-1);
      } else if (inputValue.trim()) {
        addSkill(inputValue.trim());
      }
    }
    if (e.key === 'Backspace' && !inputValue && selectedSkills.length > 0) {
      removeSkill(selectedSkills[selectedSkills.length - 1]);
    }
  };

  return (
    <div style={{ position: 'relative' }} ref={containerRef}>
      <div
        className={`af-input ${error ? 'af-input--error' : ''}`}
        style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', cursor: 'text', minHeight: '42px', padding: '6px 10px' }}
        onClick={() => { setShowDropdown(true); inputRef.current?.focus(); }}
      >
        {selectedSkills.map(skill => (
          <span key={skill} style={{
            display: 'flex', alignItems: 'center', gap: '4px',
            background: '#e0f2fe', color: '#0369a1', fontSize: '0.78rem',
            fontWeight: '600', padding: '3px 10px', borderRadius: '999px',
            border: '1px solid #7dd3fc'
          }}>
            {skill}
            <button type="button"
              onClick={(e) => { e.stopPropagation(); removeSkill(skill); }}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: '#0369a1', fontWeight: 'bold', fontSize: '0.9rem',
                lineHeight: 1, padding: 0, marginLeft: '2px'
              }}>×</button>
          </span>
        ))}
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          placeholder={selectedSkills.length === 0 ? 'Search and add skills...' : ''}
          onChange={(e) => { setInputValue(e.target.value); setShowDropdown(true); setHighlightedIndex(-1); }}
          onFocus={() => setShowDropdown(true)}
          onKeyDown={handleKeyDown}
          style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: '0.9rem', flex: 1, minWidth: '120px' }}
        />
        {selectedSkills.length > 0 && (
          <button type="button"
            onClick={(e) => { e.stopPropagation(); setShowDropdown(true); setTimeout(() => inputRef.current?.focus(), 0); }}
            style={{
              width: '22px', height: '22px', borderRadius: '50%',
              background: '#4f8ef7', color: 'white', border: 'none',
              fontWeight: 'bold', fontSize: '1rem', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}>+</button>
        )}
      </div>

      {selectedSkills.length > 0 && showDropdown && (
        <input
          type="text"
          value={inputValue}
          placeholder="Search skills..."
          onChange={(e) => { setInputValue(e.target.value); setShowDropdown(true); setHighlightedIndex(-1); }}
          onKeyDown={handleKeyDown}
          autoFocus
          className="af-input"
          style={{ marginTop: '4px', width: '100%' }}
        />
      )}

      {showDropdown && allOptions.length > 0 && (
        <ul ref={dropdownRef} style={{
          position: 'absolute', zIndex: 50, width: '100%',
          background: 'white', border: '1px solid #e2e8f0',
          borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
          overflowY: 'auto', maxHeight: '180px', marginTop: '4px',
          padding: 0, listStyle: 'none'
        }}>
          {allOptions.map((skill, index) => (
            <li key={skill} id={`skill-option-${index}`}
              onMouseDown={(e) => {
                e.preventDefault();
                if (skill === '__OTHER__') addSkill(inputValue.trim());
                else addSkill(skill);
                setHighlightedIndex(-1);
              }}
              onMouseEnter={() => setHighlightedIndex(index)}
              onMouseLeave={() => setHighlightedIndex(-1)}
              style={{
                padding: '8px 14px', fontSize: '0.88rem', cursor: 'pointer',
                color: skill === '__OTHER__' ? '#2563eb' : highlightedIndex === index ? '#2563eb' : '#374151',
                background: highlightedIndex === index ? '#eff6ff' : 'white',
                fontWeight: skill === '__OTHER__' ? '600' : '400',
                borderTop: skill === '__OTHER__' ? '1px solid #f1f5f9' : 'none',
              }}>
              {skill === '__OTHER__' ? `+ Add "${inputValue.trim()}" as custom skill` : skill}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── ApplicationForm ───────────────────────────────────────────────────────────
function ApplicationForm({ publicUrlKey, country = 'IN' }) {
  const locale = LOCALE_CONFIG[country] || LOCALE_CONFIG.IN;

  const [form, setForm]                     = useState(() => getInitialState(country));
  const [resume, setResume]                 = useState(null);
  const [coverLetter, setCoverLetter]       = useState(null);
  const [additionalDocs, setAdditionalDocs] = useState([]);
  const [languagesKnown, setLanguagesKnown] = useState('[]');
  const [errors, setErrors]                 = useState({});
  const [submitting, setSubmitting]         = useState(false);
  const [submitted, setSubmitted]           = useState(false);
  const [serverError, setServerError]       = useState('');
  const [showRetainPopup, setShowRetainPopup]   = useState(false);
  const [retainCvForFuture, setRetainCvForFuture] = useState(null);
  const [isDuplicate, setIsDuplicate]           = useState(false);

  // Force the browser tab title here at runtime — this overrides whatever
  // static <title> is baked into this project's index.html (e.g. the
  // create-react-app default "React App"), without needing to touch that file.
  useEffect(() => {
    document.title = 'Candidate Tracker';
  }, []);

  function handleChange(e) {
    const { name, value } = e.target;
    let nextValue = value;

    // Sanitize as the person types so invalid characters can never land in
    // these fields in the first place, rather than only catching them later.
    if (name === 'firstName' || name === 'lastName') {
      nextValue = value.replace(/[^A-Za-z\s'-]/g, '');
    } else if (name === 'phone') {
      nextValue = value.replace(/[^\d\s()-]/g, '');
    } else if (name === 'currentSalary' || name === 'expectedSalary') {
      nextValue = value.replace(/[^\d.]/g, '');
      const parts = nextValue.split('.');
      if (parts.length > 2) nextValue = `${parts[0]}.${parts.slice(1).join('')}`;
    } else if (name === 'experience' || name === 'noticePeriod') {
      // Whole numbers only — strips out '-', '+', 'e'/'E', and decimals that
      // a native <input type="number"> would otherwise still let through.
      nextValue = value.replace(/[^\d]/g, '');
    }

    const updatedForm = { ...form, [name]: nextValue };
    if (name === 'source' && nextValue !== 'Referral') {
      updatedForm.referralEmployeeId = '';
      setErrors((prev) => ({ ...prev, referralEmployeeId: '' }));
    }
    setForm(updatedForm);

    // Real-time feedback: once a field has been touched, keep its error
    // message in sync on every keystroke instead of waiting for submit.
    if (errors[name] !== undefined) {
      setErrors((prev) => ({ ...prev, [name]: validateField(name, nextValue, updatedForm) }));
    }
  }

  function handleBlur(e) {
    const { name, value } = e.target;
    const message = validateField(name, value, form);
    setErrors((prev) => ({ ...prev, [name]: message }));
  }

  function handleFileChange(e, type) {
    const file = e.target.files[0];
    if (!file) return;

    const allowed = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];

    if (!allowed.includes(file.type)) {
      setErrors((prev) => ({ ...prev, [type]: 'Only PDF, DOC, or DOCX files allowed.' }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, [type]: 'File size must be under 5 MB.' }));
      return;
    }

    if (type === 'resume') {
      setResume(file);
      if (retainCvForFuture === null) setShowRetainPopup(true);
    }
    if (type === 'coverLetter')    setCoverLetter(file);

    setErrors((prev) => ({ ...prev, [type]: '' }));
  }

  function validate() {
    const fieldsToCheck = [
      'firstName', 'lastName', 'email', 'phone', 'location',
      'currentSalary', 'expectedSalary', 'experience', 'noticePeriod', 'referralEmployeeId',
      'visaStatus', 'employmentType', 'source', 'skills',
    ];
    const e = {};
    fieldsToCheck.forEach((field) => {
      const message = validateField(field, form[field], form);
      if (message) e[field] = message;
    });
    const languagesMessage = validateField('languagesKnownField', languagesKnown, form);
    if (languagesMessage) e.languagesKnownField = languagesMessage;
    if (!resume) e.resume = 'Please upload your resume.';
    return e;
  }

  function handleAdditionalFilesChange(e) {
    const picked = Array.from(e.target.files || []);
    e.target.value = ''; // lets the same file be picked again after it was removed
    if (picked.length === 0) return;

    const allowed = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];

    const next = [...additionalDocs];
    let message = '';

    for (const file of picked) {
      if (next.length >= MAX_ADDITIONAL_DOCS) {
        message = `You can upload a maximum of ${MAX_ADDITIONAL_DOCS} additional documents.`;
        break;
      }
      if (!allowed.includes(file.type)) {
        message = 'Only PDF, DOC, or DOCX files allowed.';
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        message = `"${file.name}" is larger than 5 MB.`;
        continue;
      }
      // skip the same file picked twice
      if (next.some((f) => f.name === file.name && f.size === file.size)) continue;
      next.push(file);
    }

    setAdditionalDocs(next);
    setErrors((prev) => ({ ...prev, additionalDocs: message }));
  }

  function removeAdditionalDoc(index) {
    setAdditionalDocs((prev) => prev.filter((_, i) => i !== index));
    setErrors((prev) => ({ ...prev, additionalDocs: '' }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    let parsedLanguages = [];
    try { parsedLanguages = JSON.parse(languagesKnown) || []; } catch {}
    const languagesString = parsedLanguages
      .map(l => `${l.language} (${l.proficiency})`)
      .join(', ');

    const payload = JSON.stringify({
      firstName:              form.firstName,
      lastName:               form.lastName,
      email:                  form.email,
      phone:                  `${form.phoneDialCode} ${form.phone}`,
      location:               form.location,
      experience:             form.experience,
      currentSalary:          form.currentSalary,
      currentSalaryCurrency:  form.currentSalaryCurrency,
      expectedSalary:         form.expectedSalary,
      expectedSalaryCurrency: form.expectedSalaryCurrency,
      skills:                 form.skills,
      languagesKnown:         languagesString,
      noticePeriod:           form.noticePeriod,
      visaStatus:             form.visaStatus === 'Other'
                                ? (form.visaStatusOther || 'Other')
                                : form.visaStatus,
      applicationStatus:      form.applicationStatus,
      employmentType:         form.employmentType,
      source:                 form.source === 'Other'
                                ? (form.sourceOther || 'Other')
                                : form.source,
      retainCvForFuture:      retainCvForFuture === true,
      referralEmployeeId:     form.source === 'Referral' ? form.referralEmployeeId.trim() : null,
    });

    const formData = new FormData();
    formData.append('payload', payload);
    formData.append('cv', resume);
    if (coverLetter)    formData.append('coverLetter', coverLetter);
    additionalDocs.forEach((file) => formData.append('additionalDocuments', file));

    try {
      setSubmitting(true);
      const response = await fetch(
        `https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/public/apply/${publicUrlKey}`,
        { method: 'POST', body: formData }
      );

      if (!response.ok) {
        const errorText = await response.text();
        // ── Duplicate detected from backend ──
        if (response.status === 409 || errorText?.toLowerCase().includes('already applied')) {
          setIsDuplicate(true);
          return;
        }
        throw new Error(errorText || `Submission failed (status ${response.status})`);
      }

      setSubmitted(true);
    } catch (err) {
      setServerError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  // ── Success screen ─────────────────────────────────────────────────────────
  if (submitted) {
    return (
      <div className="af-success">
        <div className="af-success__icon">✓</div>
        <h2>Application Submitted!</h2>
        <p>Thank you, <strong>{form.firstName}</strong>! We'll contact you at <strong>{form.email}</strong> soon.</p>
      </div>
    );
  }

  // ── Form ───────────────────────────────────────────────────────────────────
  return (
    <form className="af-form" onSubmit={handleSubmit} noValidate>

      <div className="af-form__header">
        <h2 className="af-form__title">Apply for this Position</h2>
        <p className="af-form__subtitle">Fields marked <span style={{color:'#4f8ef7'}}>*</span> are required.</p>
      </div>

      {/* ── Personal Information ── */}
      <div className="af-section-title">Personal Information</div>
      <div className="af-grid">

        <Field label="First Name" required error={errors.firstName}>
          <input className={`af-input ${errors.firstName ? 'af-input--error' : ''}`}
            type="text" name="firstName" value={form.firstName}
            onChange={handleChange} onBlur={handleBlur} placeholder={locale.firstNamePlaceholder} />
        </Field>

        <Field label="Last Name" required error={errors.lastName}>
          <input className={`af-input ${errors.lastName ? 'af-input--error' : ''}`}
            type="text" name="lastName" value={form.lastName}
            onChange={handleChange} onBlur={handleBlur} placeholder={locale.lastNamePlaceholder} />
        </Field>

        <Field label="Email Address" required error={errors.email}>
          <input className={`af-input ${errors.email ? 'af-input--error' : ''}`}
            type="email" name="email" value={form.email}
            onChange={handleChange} onBlur={handleBlur} placeholder={locale.emailPlaceholder} />
        </Field>

        <Field label="Phone Number" required error={errors.phone}>
          <div style={{ display: 'flex', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}
               className={errors.phone ? 'af-input--error' : ''}>
            <select name="phoneDialCode" value={form.phoneDialCode} onChange={handleChange}
              style={{ border: 'none', outline: 'none', background: '#f8fafc', padding: '0 8px',
                       borderRight: '1px solid #e2e8f0', fontSize: '0.9rem', cursor: 'pointer' }}>
              {PHONE_COUNTRIES.map(c => (
                <option key={c.code} value={c.code}>{c.flag} {c.label}</option>
              ))}
            </select>
            <input className="af-input" style={{ border: 'none', borderRadius: 0, flex: 1 }}
              type="tel" name="phone" value={form.phone}
              onChange={handleChange} onBlur={handleBlur} placeholder={locale.phonePlaceholder} />
          </div>
        </Field>

        <Field label="Current Location" required error={errors.location}>
          <input className={`af-input ${errors.location ? 'af-input--error' : ''}`}
            type="text" name="location" value={form.location}
            onChange={handleChange} onBlur={handleBlur} placeholder={locale.locationPlaceholder} />
        </Field>

        <Field label="Visa / Work Authorization" required error={errors.visaStatus}>
          <select className={`af-input ${errors.visaStatus ? 'af-input--error' : ''}`} name="visaStatus" value={form.visaStatus} onChange={handleChange} onBlur={handleBlur}>
            <option value="">Select visa status</option>
            {['Citizen', 'Permanent Resident', 'H1B', 'L1', 'OPT / CPT', 'Other'].map(v =>
              <option key={v} value={v}>{v}</option>)}
          </select>
          {form.visaStatus === 'Other' && (
            <input className="af-input" style={{ marginTop: '8px' }}
              type="text" name="visaStatusOther" value={form.visaStatusOther || ''}
              onChange={handleChange} placeholder="Please specify your visa / work authorization" />
          )}
        </Field>

      </div>

      {/* ── Professional Details ── */}
      <div className="af-section-title">Professional Details</div>
      <div className="af-grid">

      <Field label="Current Salary" required error={errors.currentSalary}>
        <div style={{ display: 'flex', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}
          className={errors.currentSalary ? 'af-input--error' : ''}>
            <select name="currentSalaryCurrency" value={form.currentSalaryCurrency} onChange={handleChange}
              style={{ border: 'none', outline: 'none', background: '#f8fafc', padding: '0 10px',
                       borderRight: '1px solid #e2e8f0', fontSize: '0.9rem', cursor: 'pointer' }}>
              {CURRENCIES.map(c => <option key={c.symbol} value={c.symbol}>{c.label}</option>)}
            </select>
            <input className="af-input" style={{ border: 'none', borderRadius: 0, flex: 1 }}
              type="text" inputMode="decimal" name="currentSalary" value={form.currentSalary}
              onChange={handleChange} onBlur={handleBlur}
              placeholder={locale.salaryPlaceholder} />
          </div>
        </Field>

        <Field label="Expected Salary" required error={errors.expectedSalary}>
          <div style={{ display: 'flex', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}
               className={errors.expectedSalary ? 'af-input--error' : ''}>
            <select name="expectedSalaryCurrency" value={form.expectedSalaryCurrency} onChange={handleChange}
              style={{ border: 'none', outline: 'none', background: '#f8fafc', padding: '0 10px',
                       borderRight: '1px solid #e2e8f0', fontSize: '0.9rem', cursor: 'pointer' }}>
              {CURRENCIES.map(c => <option key={c.symbol} value={c.symbol}>{c.label}</option>)}
            </select>
            <input className="af-input" style={{ border: 'none', borderRadius: 0, flex: 1 }}
              type="text" inputMode="decimal" name="expectedSalary" value={form.expectedSalary}
              onChange={handleChange} onBlur={handleBlur}
              placeholder={locale.salaryPlaceholder} />
          </div>
        </Field>

        <Field label="Years of Experience" required error={errors.experience}>
          <input className={`af-input ${errors.experience ? 'af-input--error' : ''}`}
            type="number" name="experience" value={form.experience}
            onChange={handleChange} onBlur={handleBlur}
            placeholder={locale.experiencePlaceholder} min="0" max="50" />
        </Field>

        <Field label="Notice Period (days)" required error={errors.noticePeriod}>
          <input className={`af-input ${errors.noticePeriod ? 'af-input--error' : ''}`}
            type="number" name="noticePeriod" value={form.noticePeriod}
            onChange={handleChange} onBlur={handleBlur}
            placeholder={locale.noticePlaceholder} min="0" max="365" />
        </Field>

        <Field label="Employment Type" required error={errors.employmentType}>
          <select className={`af-input ${errors.employmentType ? 'af-input--error' : ''}`} name="employmentType" value={form.employmentType} onChange={handleChange} onBlur={handleBlur}>
            <option value="">Select type</option>
            {['Full-Time', 'Part-Time', 'Freelancing', 'Consultant', 'Internship'].map(t =>
              <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>

        <Field label="How did you hear about us?" required error={errors.source}>
          <select className={`af-input ${errors.source ? 'af-input--error' : ''}`} name="source" value={form.source} onChange={handleChange} onBlur={handleBlur}>
            <option value="">Select source</option>
            {['LinkedIn', 'Naukri', 'Indeed', 'Company Website', 'Referral', 'Other'].map(s =>
              <option key={s} value={s}>{s}</option>)}
          </select>
          {form.source === 'Other' && (
            <input className="af-input" style={{ marginTop: '8px' }}
              type="text" name="sourceOther" value={form.sourceOther || ''}
              onChange={handleChange} placeholder="Please specify how you heard about us" />
          )}
          {form.source === 'Referral' && (
            <>
              <label className="af-label" style={{ marginTop: '10px' }}>
                Employee ID<span style={{ color: '#4f8ef7' }}> *</span>
              </label>
              <input className={`af-input ${errors.referralEmployeeId ? 'af-input--error' : ''}`}
                type="text" name="referralEmployeeId" value={form.referralEmployeeId || ''}
                maxLength={30} onChange={handleChange} onBlur={handleBlur}
                placeholder="Employee ID of the person who referred you" />
              {errors.referralEmployeeId && (
                <span className="af-error-msg">● {errors.referralEmployeeId}</span>
              )}
            </>
          )}
        </Field>

        <Field label="Skills" required error={errors.skills} hint="Search and select your skills">
          <SkillTagInput
            value={form.skills}
            onChange={(val) => {
              setForm(prev => ({ ...prev, skills: val }));
              if (errors.skills) setErrors(prev => ({ ...prev, skills: '' }));
            }}
            error={errors.skills}
          />
        </Field>

        <Field label="Languages Known" required error={errors.languagesKnownField} hint="Add a language, then select proficiency">
          <LanguageInput
            value={languagesKnown}
            onChange={(val) => {
              setLanguagesKnown(val);
              if (errors.languagesKnownField) setErrors(prev => ({ ...prev, languagesKnownField: '' }));
            }}
            error={errors.languagesKnownField}
          />
        </Field>

      </div>

      {/* ── Documents ── */}
      <div className="af-section-title">Documents</div>

      <Field label="Resume / CV" required error={errors.resume} hint="PDF, DOC or DOCX · Max 5MB">
        <label className={`af-file-label ${resume ? 'af-file-label--has-file' : ''} ${errors.resume ? 'af-file-label--error' : ''}`}>
          <span style={{fontSize:'1.4rem'}}>{resume ? '📄' : '⬆️'}</span>
          <div style={{flex:1}}>
            <span className="af-file-text">{resume ? resume.name : 'Click to upload Resume / CV'}</span>
            {resume && <span style={{display:'block', fontSize:'0.72rem', color:'#38e8c5'}}>{(resume.size/1024).toFixed(0)} KB</span>}
          </div>
          <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => handleFileChange(e, 'resume')} style={{display:'none'}} />
        </label>
      </Field>

      <Field label="Cover Letter" error={errors.coverLetter} hint="Optional · PDF, DOC or DOCX · Max 5MB">
        <label className={`af-file-label ${coverLetter ? 'af-file-label--has-file' : ''} ${errors.coverLetter ? 'af-file-label--error' : ''}`}>
          <span style={{fontSize:'1.4rem'}}>{coverLetter ? '📄' : '📝'}</span>
          <div style={{flex:1}}>
            <span className="af-file-text">{coverLetter ? coverLetter.name : 'Click to upload Cover Letter (optional)'}</span>
            {coverLetter && <span style={{display:'block', fontSize:'0.72rem', color:'#38e8c5'}}>{(coverLetter.size/1024).toFixed(0)} KB</span>}
          </div>
          <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => handleFileChange(e, 'coverLetter')} style={{display:'none'}} />
        </label>
      </Field>

      <Field label="Additional Documents" error={errors.additionalDocs} hint={`Optional · PDF, DOC or DOCX · Max 5MB each · ${additionalDocs.length}/${MAX_ADDITIONAL_DOCS} files added`}>
        {Array.from({ length: MAX_ADDITIONAL_DOCS }).map((_, index) => {
          const file = additionalDocs[index];
          return file ? (
            <div key={`file-${index}-${file.name}-${file.size}`}
                 className="af-file-label af-file-label--has-file"
                 style={{ cursor: 'default', padding: '10px 16px', marginBottom: '8px' }}>
              <span style={{fontSize:'1.4rem'}}>📄</span>
              <div style={{flex:1, minWidth:0}}>
                <span className="af-file-text">{file.name}</span>
                <span style={{display:'block', fontSize:'0.72rem', color:'#38e8c5'}}>{(file.size/1024).toFixed(0)} KB</span>
              </div>
              <button type="button" onClick={() => removeAdditionalDoc(index)} title="Remove file"
                style={{ background:'none', border:'none', cursor:'pointer', color:'#94a3b8',
                         fontSize:'1.2rem', lineHeight:1, padding:'0 4px', flexShrink:0 }}>×</button>
            </div>
          ) : (
            <label key={`empty-${index}`} className="af-file-label"
                   style={{ padding: '10px 16px', marginBottom: '8px' }}>
              <span style={{fontSize:'1.4rem'}}>📎</span>
              <div style={{flex:1}}>
                <span className="af-file-text">Click to upload file {index + 1} (optional)</span>
              </div>
              <input type="file" multiple accept=".pdf,.doc,.docx" onChange={handleAdditionalFilesChange} style={{display:'none'}} />
            </label>
          );
        })}
      </Field>

      {serverError && <div className="af-server-error">⚠ {serverError}</div>}

      {/* ── Retain CV Popup ── */}
      {showRetainPopup && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
          background: 'rgba(0,0,0,0.5)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 9999,
        }}>
          <div style={{
            background: 'white', padding: '24px', borderRadius: '12px',
            width: '90%', maxWidth: '420px',
            boxShadow: '0 10px 30px rgba(0,0,0,0.2)', textAlign: 'center',
          }}>
            <h3 style={{ marginBottom: '12px', color: '#1e293b' }}>Keep CV for Future Openings?</h3>
            <p style={{ marginBottom: '24px', color: '#64748b', lineHeight: '1.5' }}>
              Would you like us to retain your CV and contact you for future job opportunities?
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button type="button"
                onClick={() => { setRetainCvForFuture(true); setShowRetainPopup(false); }}
                style={{ padding: '10px 22px', border: 'none', borderRadius: '8px',
                         background: '#2563eb', color: 'white', cursor: 'pointer',
                         fontWeight: '600', fontSize: '0.9rem' }}>Yes</button>
              <button type="button"
                onClick={() => { setRetainCvForFuture(false); setShowRetainPopup(false); }}
                style={{ padding: '10px 22px', border: '1px solid #cbd5e1', borderRadius: '8px',
                         background: 'white', color: '#334155', cursor: 'pointer',
                         fontWeight: '600', fontSize: '0.9rem' }}>No</button>
            </div>
          </div>
        </div>
      )}

 {/* ── Already Applied Popup ── */}
{isDuplicate && (
  <div style={{
    position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
    background: 'rgba(0,0,0,0.35)', display: 'flex',
    alignItems: 'center', justifyContent: 'center', zIndex: 9999,
    backdropFilter: 'blur(1px)',
  }}>
    <div style={{
      background: 'white', borderRadius: '14px',
      width: '90%', maxWidth: '400px',
      boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
      overflow: 'hidden', animation: 'fadeInUp 0.2s ease',
      textAlign: 'center',
    }}>
      <div style={{ padding: '32px 28px' }}>

        <p style={{ margin: '0 0 12px', fontWeight: '700', color: '#1e293b', fontSize: '1.05rem' }}>
          Already Applied
        </p>

        <p style={{ margin: '0 0 28px', color: '#64748b', fontSize: '0.875rem', lineHeight: '1.7' }}>
          You have already applied for this job using{' '}
          <span style={{ fontWeight: '600', color: '#334155' }}>{form.email}</span>.
        </p>

        <button
          type="button"
          onClick={() => setIsDuplicate(false)}
          style={{
            width: '100%', padding: '12px',
            background: '#3b82f6',
            color: 'white', border: 'none', borderRadius: '10px',
            fontWeight: '600', fontSize: '0.95rem', cursor: 'pointer',
            transition: 'background 0.15s',
          }}
          onMouseEnter={e => e.currentTarget.style.background = '#2563eb'}
          onMouseLeave={e => e.currentTarget.style.background = '#3b82f6'}
        >
          OK, Got it
        </button>

      </div>
    </div>
  </div>
)}

      <button type="submit" className="af-submit-btn" disabled={submitting}>
        {submitting ? '⏳ Submitting…' : 'Submit Application →'}
      </button>

    </form>
  );
}

// ── Field ─────────────────────────────────────────────────────────────────────
export function Field({ label, required, error, hint, children }) {
  return (
    <div className={`af-field ${error ? 'af-field--error' : ''}`}>
      <label className="af-label">
        {label}{required && <span style={{color:'#4f8ef7'}}> *</span>}
      </label>
      {children}
      {hint && !error && <span className="af-hint">{hint}</span>}
      {error && <span className="af-error-msg">● {error}</span>}
    </div>
  );
}

export default ApplicationForm;
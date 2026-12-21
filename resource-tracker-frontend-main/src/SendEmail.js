import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header from "./Header";
import axios from "axios";
import { ClipLoader } from "react-spinners";

function SendEmail() {
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const stateEmail = location.state?.email;
    if (stateEmail) {
      setEmail(stateEmail);
    } else {
      setEmail(localStorage.getItem("emp_email") || '');
    }
  }, [location.state]);

  const sendmail = () => {
    if (message !== '' && subject !== '') {
      const payload = {
        email,
        emailBody: message,
        subject,
        isTrue: false,
      };
      setSending(true);
      axios
        .post("https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/resource/sendEmail", payload)
        .then(() => {
          setSending(false);
          navigate('/manageresources');
        })
        .catch((err) => {
          setSending(false);
          setError("Failed to send email. Please try again.");
        });
    } else {
      setError('All fields are mandatory');
    }
  };

  return (
    <div className="rt-shell rt-ui">
      <aside className="rt-aside">
        <Sidebar />
      </aside>
      <div className="flex-1 flex flex-col">
        <header className="rt-header">
          <Header />
        </header>
        <main className="rt-main rt-main-center">
          <div className="rt-card rt-card-narrow">
            <h2 className="rt-card-title">
              Send Email
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-gray-700 mb-1">Email:</label>
                <input
                  type="text"
                  readOnly
                  value={email}
                  className="w-full border border-gray-300 rounded px-3 py-2 bg-gray-100"
                />
              </div>
              <div>
                <label className="block text-gray-700 mb-1">
                  Subject <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Enter subject"
                  onChange={(e) => {
                    setSubject(e.target.value);
                    setError('');
                  }}
                  value={subject}
                  className="w-full border border-gray-300 rounded px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-gray-700 mb-1">
                  Email Body <span className="text-red-500">*</span>
                </label>
                <textarea
                  placeholder="Enter message"
                  onChange={(e) => {
                    setMessage(e.target.value);
                    setError('');
                  }}
                  value={message}
                  rows={4}
                  className="w-full border border-gray-300 rounded px-3 py-2"
                />
              </div>
              {error && <p className="text-red-500 text-sm">{error}</p>}
              <div className="flex justify-end space-x-4 pt-4">
                <button
                  onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/manageresources'))}
                  disabled={sending}
                  className="px-4 py-2 bg-gray-300 hover:bg-gray-400 text-gray-800 rounded disabled:opacity-50"
                >
                  Back
                </button>
                <button
                  onClick={sendmail}
                  disabled={sending}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded disabled:opacity-70 flex items-center gap-2"
                >
                  {sending ? (
                    <>
                      <ClipLoader size={16} color="#ffffff" />
                      Sending...
                    </>
                  ) : (
                    "Send"
                  )}
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default SendEmail;
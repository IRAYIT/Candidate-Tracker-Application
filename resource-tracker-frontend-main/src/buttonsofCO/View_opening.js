import axios from "axios";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../Sidebar";
import Header from "../Header";

function View_opening() {
  const [openingname, setOpeningname]       = useState('');
  // const [hours, setHours]                   = useState('');          // Removed by HR
  // const [shifttimings, setShifttimings]     = useState('');          // Removed by HR
  // const [payment, setPayment]               = useState('');          // Removed by HR
  // const [paymenttype, setPaymenttype]       = useState('');          // Removed by HR
  const [technology, setTechnology]         = useState('');
  const [experience, setExperience]         = useState('');
  // const [employmenttype, setEmploymenttype] = useState('');          // Removed by HR
  const [skills, setSkills]                 = useState('');
  const [status, setStatus]                 = useState('');
  const [location, setLocation]             = useState('');
  const [description, setDescription]       = useState('');
  const [openingDate, setOpeningDate]       = useState('');
  const [numberOfPositions, setNumberOfPositions] = useState('');
  const [startDate, setStartDate]           = useState('');
  const [endDate, setEndDate]               = useState('');
  const [publicUrl, setPublicUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();
const userRole = parseInt(localStorage.getItem("permissionid"));

  useEffect(() => {
    const openingid = localStorage.getItem("opening_id");
    axios
      .get(`https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/openings/${openingid}`)
      .then((res) => {
        setOpeningname(res.data.name);
        // setHours(res.data.hours);                    // Removed by HR
        // setShifttimings(res.data.shiftTimings);       // Removed by HR
        // setPayment(res.data.payment);                 // Removed by HR
        // setPaymenttype(res.data.paymentType);         // Removed by HR
        setTechnology(res.data.technology);
        setSkills(res.data.skill);
        // setEmploymenttype(res.data.employmentType);   // Removed by HR
        setExperience(res.data.experience);
        setStatus(res.data.status);
        setLocation(res.data.location);
        setDescription(res.data.description);
        setOpeningDate(res.data.openingDate?.split('T')[0] || '');
        setNumberOfPositions(res.data.numberOfPositions ?? '');
        setStartDate(res.data.startDate?.split('T')[0] || '');
        setEndDate(res.data.endDate?.split('T')[0] || '');
        setPublicUrl(res.data.publicUrl);
      });
  }, []);

  const handleCopy = () => {
    navigator.clipboard.writeText(publicUrl).then(() => {
      setCopied(true);
  
      setTimeout(() => {
        setCopied(false);
      }, 1000);
    });
  };

  const ReadField = ({ label, value }) => (
    <div>
      <label className="font-semibold mb-1 block">{label}</label>
      <input
        type="text"
        value={value ?? ''}
        readOnly
        className="border-2 border-yellow-400 p-2 rounded w-full bg-gray-50 text-gray-700"
      />
    </div>
  );

  const skillList = skills
    ? skills.split(',').map(s => s.trim()).filter(Boolean)
    : [];

  return (
    <div className="rt-shell rt-ui">
      <aside className="rt-aside">
        <Sidebar />
      </aside>

      <div className="flex-1 flex flex-col">
        <header className="rt-header">
          <Header />
        </header>

        <main className="rt-main">
          <div className="rt-card">
            <h2 className="rt-card-title">
              View Opening
            </h2>

            <div className="space-y-6">

              {/* Row: Opening Name (full width — Hours removed) */}
              <div className="w-full">
                <ReadField label="Opening Name *" value={openingname} />
              </div>

              {/* Removed by HR:
                <div className="flex flex-wrap gap-4 justify-between">
                  <div className="w-full md:w-[48%]">
                    <ReadField label="Hours *" value={hours} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 justify-between">
                  <div className="w-full md:w-[48%]">
                    <ReadField label="Shift Timings *" value={shifttimings} />
                  </div>
                  <div className="w-full md:w-[48%]">
                    <ReadField label="Payment" value={payment} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 justify-between">
                  <div className="w-full md:w-[48%]">
                    <ReadField label="Payment Type *" value={paymenttype} />
                  </div>
                </div>
              */}

              {/* Row: Technology (full width — Payment Type removed) */}
              <div className="w-full">
                <ReadField label="Technology *" value={technology} />
              </div>

              <div className="flex flex-wrap gap-4 justify-between">
                <div className="w-full md:w-[48%]">
                  <ReadField label="Experience *" value={experience} />
                </div>
                {/* Removed by HR:
                  <div className="w-full md:w-[48%]">
                    <ReadField label="Employment Type *" value={employmenttype} />
                  </div>
                */}
                <div className="w-full md:w-[48%]">
                  <ReadField label="Location *" value={location} />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 justify-between">
                <div className="w-full md:w-[48%]">
                  <ReadField label="Opening Date *" value={openingDate} />
                </div>
                <div className="w-full md:w-[48%]">
                  <ReadField label="Number of Positions *" value={numberOfPositions} />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 justify-between">
                <div className="w-full md:w-[48%]">
                  <ReadField label="Start Date *" value={startDate} />
                </div>
                <div className="w-full md:w-[48%]">
                  <ReadField label="End Date *" value={endDate} />
                </div>
              </div>

              <div className="w-full">
                <label className="font-semibold mb-1 block">Skills *</label>
                <div className="border-2 border-yellow-400 rounded p-2 min-h-[42px] bg-gray-50 flex flex-wrap gap-2">
                  {skillList.length > 0 ? (
                    skillList.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium px-3 py-1 rounded-full"
                      >
                        {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-gray-400 text-sm">No skills listed</span>
                  )}
                </div>
              </div>

              <div className="w-full">
                <ReadField label="Status *" value={status} />
              </div>

              <div className="w-full">
                <label className="font-semibold mb-1 block">
                  Job Opening url
                </label>

                <div className="flex items-center border-2 border-yellow-400 rounded w-full bg-gray-50">
                  <input
                    type="text"
                    value={publicUrl ?? ''}
                    readOnly
                    className="p-2 flex-1 bg-gray-50 text-gray-700 outline-none"
                  />

                  <button
                    type="button"
                    onClick={handleCopy}
                    className={`px-4 py-2 mr-1 rounded font-semibold text-sm transition ${
                      copied
                        ? "bg-green-600 text-white"
                        : "bg-gradient-to-r from-blue-600 via-blue-400 to-yellow-400 text-white hover:from-blue-700 hover:via-blue-500 hover:to-yellow-500"
                    }`}
                  >
                    {copied ? "✓ Copied" : "Copy"}
                  </button>
                </div>
              </div>

              <div className="w-full">
                <label className="font-semibold mb-1 block">Description</label>
                <textarea
                  value={description ?? ''}
                  readOnly
                  className="border-2 border-yellow-400 p-2 rounded w-full resize-none bg-gray-50 text-gray-700"
                  rows={5}
                />
              </div>

            </div>

            <div className="flex gap-4 p-4 items-center justify-center mt-8">
              <button
                onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/current_openings'))}
                className="px-6 py-2 rounded-md border border-gray-400 bg-white text-gray-800 hover:bg-gray-100 transition cursor-pointer"
              >
                Back
              </button>

              {userRole !== 4 && (  // ✅ Edit button hidden for role 4
                <button
                  onClick={() => navigate('/edit_opening')}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-md font-semibold transition cursor-pointer"
                >
                  Edit
                </button>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default View_opening;
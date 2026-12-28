import './App.css';
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import Login from './Login';
import ManageResources from './ManageResources';
import Forgotpassword from './Forgotpassword';
import Header from './Header';
import Resource_view from './buttonsofMR/Resource_view';
import UserOverview from './UserOverview';
import Resource_edit from './buttonsofMR/Resource_edit';
import Current_openings from './Current_openings';
import ManageProjects from './ManageProjects';
import View_project from './buttonsofMP/View_project';
import Edit_project from './buttonsofMP/Edit_project';
import Addproject from './Addproject';
import Addopening from './Addopening';
import View_opening from './buttonsofCO/View_opening';
import OpeningDashboard from './OpeningDashboard';
import Edit_opening from './buttonsofCO/Edit_opening';
import Addresource from './Addresource';
import MyProfile from './MyProfile';
import EditProfile from './EditProfile';
import SendEmail from './SendEmail';
import EmailAll from './EmailAll';
import Attachments from './Attachments';
import ApplicationPage from './pages/ApplicationPage';
import AppliedCandidates from './AppliedCandidates';
import CandidateView from './CandidateView';
import TrackApplication from "./pages/Track/TrackApplication";
import SetNewPassword from './Setnewpassword';
import Dashboard from './Dashboard';
import VerifyEmail from './VerifyEmail';
import { getToken } from './setupAuth';
import ChangePassword from './ChangePassword';
import Activity from './Activity';
import Calendar from './Calendar';
import Interns from './Interns';
import VendorApplicationPage from './pages/VendorApplicationPage';
import VendorCandidates from './VendorCandidates';
import VendorCandidateView from './VendorCandidateView';

// Sends visitors without a login token back to the login page
function Protected({ children }) {
  return getToken() ? children : <Navigate to="/" replace />;
}

// Only Admin (permissionid "1") may open this page
function AdminOnly({ children }) {
  if (!getToken()) return <Navigate to="/" replace />;
  return localStorage.getItem("permissionid") === "1"
    ? children
    : <Navigate to="/dashboard" replace />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public */}
        <Route path='/' element={<Login />} />
        <Route path='/forgotpassword' element={<Forgotpassword />} />
        <Route path='/apply/:publicUrlKey' element={<ApplicationPage />} />
        <Route path='/jobs/apply/:publicUrlKey' element={<ApplicationPage />} />
        <Route path="/track" element={<TrackApplication />} />
        <Route path='/vendor/apply' element={<VendorApplicationPage />} />

        {/* Signed-in users only */}
        <Route path='/dashboard' element={<Protected><Dashboard /></Protected>} />
        <Route path='/manageresources' element={<Protected><ManageResources /></Protected>} />
        <Route path='/header' element={<Protected><Header /></Protected>} />
        <Route path='/resource_view' element={<Protected><Resource_view /></Protected>} />
        <Route path='/user-overview' element={<AdminOnly><UserOverview /></AdminOnly>} />
        <Route path='/resource_edit' element={<Protected><Resource_edit /></Protected>} />
        <Route path='/current_openings' element={<Protected><Current_openings /></Protected>} />
        <Route path='/manageprojects' element={<Protected><ManageProjects /></Protected>} />
        <Route path='/view_project' element={<Protected><View_project /></Protected>} />
        <Route path='/edit_project' element={<Protected><Edit_project /></Protected>} />
        <Route path='/addproject' element={<Protected><Addproject /></Protected>} />
        <Route path='/addopening' element={<Protected><Addopening /></Protected>} />
        <Route path='/addresource' element={<Protected><Addresource /></Protected>} />
        <Route path='/view_opening' element={<Protected><View_opening /></Protected>} />
        <Route path='/opening-dashboard' element={<Protected><OpeningDashboard /></Protected>} />
        <Route path='/edit_opening' element={<Protected><Edit_opening /></Protected>} />
        <Route path='/myprofile' element={<Protected><MyProfile /></Protected>} />
        <Route path='/editprofile' element={<Protected><EditProfile /></Protected>} />
        <Route path='/sendemail' element={<Protected><SendEmail /></Protected>} />
        <Route path='/emailall' element={<Protected><EmailAll /></Protected>} />
        <Route path='/attachments' element={<Protected><Attachments /></Protected>} />
        <Route path="/candidate-view" element={<Protected><CandidateView /></Protected>} />
        <Route path="/applied-candidates" element={<Protected><AppliedCandidates /></Protected>} />
        <Route path="/employee-referrals" element={<Protected><AppliedCandidates key="referrals" referralsOnly /></Protected>} />
        <Route path="/vendors" element={<Protected><VendorCandidates /></Protected>} />
        <Route path="/vendor-candidate-view" element={<Protected><VendorCandidateView /></Protected>} />
        <Route path='/verify-email' element={<Protected><VerifyEmail /></Protected>} />
        <Route path='/setnewpassword' element={<Protected><SetNewPassword /></Protected>} />
        <Route path='/change-password' element={<Protected><ChangePassword /></Protected>} />
        <Route path='/activity' element={<Protected><Activity /></Protected>} />
        <Route path='/calendar' element={<Protected><Calendar /></Protected>} />
        <Route path='/interns' element={<Protected><Interns /></Protected>} />
        <Route path='/notifications' element={<Navigate to="/activity" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
import { Link } from 'react-router-dom';
import AdminLayout from '../layout/AdminLayout';


export default function AdminComponent({children}) {

  return (
    <AdminLayout>
    <div className=" items-center justify-center min-h-screen dark:bg-slate-600 p-4">    

      {children}
    </div>
    </AdminLayout>
  );
}

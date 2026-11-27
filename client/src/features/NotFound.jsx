import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

const NotFound = () => {
  return (
    <div className="min-h-[65vh] flex flex-col items-center justify-center px-4 py-12 text-center">
      <img
        src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ06xA7k6bZpT2-4FlDBe8Gy3OAyDSmSnFIVQ&s"
        alt="Page not found"
        className="w-full max-w-md rounded-2xl object-cover shadow-lg mb-6"
      />
      <h1 className="text-3xl font-bold text-slate-900 mb-2">Page Not Found</h1>
      <p className="text-slate-500 mb-6">The page you&apos;re looking for doesn&apos;t exist or has been moved.</p>
      <Link to="/">
        <Button className="bg-blue-600 hover:bg-blue-700">Go Back Home</Button>
      </Link>
    </div>
  );
};

export default NotFound;

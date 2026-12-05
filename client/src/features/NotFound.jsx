import {Link} from "react-router-dom";
import {Compass, Home} from "lucide-react";

import {Button} from "@/components/ui/button";
import {Card, CardContent} from "@/components/ui/card";
import {BackButton} from "@/components/common/BackButton";

const NotFound = () => {
    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12">
            <Card className="w-full max-w-lg border border-slate-200 shadow-sm rounded-xl bg-white">
                <CardContent className="p-8 sm:p-10 text-center space-y-6">
                    <div className="flex justify-center">
                        <div className="w-16 h-16 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                            <Compass className="w-8 h-8"/>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <p className="text-xs font-medium text-blue-600">Error 404</p>
                        <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Page Not Found</h1>
                        <p className="text-sm text-slate-500">
                            The page you&apos;re looking for doesn&apos;t exist, was moved, or requires additional access.
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                        <BackButton label="Go Back"/>
                        <Button asChild className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium">
                            <Link to="/">
                                <Home className="w-4 h-4 mr-2"/>
                                Go Back Home
                            </Link>
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};

export default NotFound;

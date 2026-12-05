import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";
import {Skeleton} from "@/components/ui/skeleton";
import {useFaqs} from "@/features/faq/hooks/useFaqs";

const Faqs = () => {
    const {data: faqs = [], isLoading, isError} = useFaqs();

    if (isLoading) {
        return (
            <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                <Skeleton className="h-8 w-64 mb-6 mx-auto"/>
                <div className="space-y-3">
                    {[1, 2, 3, 4].map((i) => (
                        <Skeleton key={i} className="h-16 w-full rounded-xl"/>
                    ))}
                </div>
            </div>
        );
    }

    if (isError) {
        return null;
    }

    return (
        <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <h2 className="text-2xl font-semibold text-slate-900 mb-6 tracking-tight text-center">
                Frequently Asked Questions
            </h2>

            {faqs.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-xl border border-slate-200 shadow-sm">
                    <p className="text-slate-500 text-sm">No FAQs available yet.</p>
                </div>
            ) : (
                <Accordion type="single" collapsible className="space-y-3">
                    {faqs.map((faq) => (
                        <AccordionItem
                            key={faq.id}
                            value={`faq-${faq.id}`}
                            className="bg-white border border-slate-200 rounded-xl px-5 shadow-sm overflow-hidden"
                        >
                            <AccordionTrigger className="text-left text-sm font-medium text-slate-800 hover:text-blue-600 hover:no-underline py-4">
                                {faq.question}
                            </AccordionTrigger>
                            <AccordionContent className="text-sm text-slate-600 leading-relaxed pb-4">
                                {faq.answer}
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
            )}
        </div>
    );
};

export default Faqs;

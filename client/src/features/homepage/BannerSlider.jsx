import {Link} from "react-router-dom";
import {
    Carousel,
    CarouselContent,
    CarouselItem,
    CarouselNext,
    CarouselPrevious,
} from "@/components/ui/carousel";
import {Skeleton} from "@/components/ui/skeleton";
import ImageWithSkeleton from "@/components/common/ImageWithSkeleton";
import {useActiveBanners} from "@/features/banner/hooks/useBanners";

const BannerSlider = () => {
    const {data: banners = [], isLoading, isError} = useActiveBanners();

    if (isLoading) {
        return <Skeleton className="w-full h-[300px] md:h-[400px] rounded-xl"/>;
    }

    if (isError || banners.length === 0) {
        return null;
    }

    return (
        <section className="w-full">
            <Carousel className="w-full" opts={{loop: true}}>
                <CarouselContent>
                    {banners.map((banner, idx) => {
                        const isInternal = banner.linkUrl?.startsWith("/");
                        return (
                            <CarouselItem key={banner.id}>
                                <div className="relative min-h-[280px] h-[300px] md:h-[400px] w-full overflow-hidden rounded-xl bg-slate-900">
                                    <ImageWithSkeleton
                                        src={banner.imageUrl}
                                        alt={banner.title}
                                        width={1400}
                                        containerClassName="h-full w-full bg-slate-900"
                                        skeletonClassName="bg-slate-800"
                                        className="h-full w-full object-cover"
                                        loading={idx === 0 ? "eager" : "lazy"}
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-r from-slate-950/80 via-slate-950/45 to-transparent flex flex-col justify-center px-14 md:px-16 text-white">
                                        <h2 className="text-2xl sm:text-3xl md:text-4xl font-semibold mb-2 md:mb-3">
                                            {banner.title}
                                        </h2>
                                        {banner.subtitle && (
                                            <p className="text-sm sm:text-lg text-slate-200 mb-6 max-w-xl">
                                                {banner.subtitle}
                                            </p>
                                        )}
                                        {banner.linkUrl && (
                                            isInternal ? (
                                                <Link
                                                    to={banner.linkUrl}
                                                    className="bg-white text-slate-900 px-5 py-2.5 rounded-lg text-sm font-medium w-fit hover:bg-slate-100 transition-colors"
                                                >
                                                    Learn More
                                                </Link>
                                            ) : (
                                                <a
                                                    href={banner.linkUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="bg-white text-slate-900 px-5 py-2.5 rounded-lg text-sm font-medium w-fit hover:bg-slate-100 transition-colors"
                                                >
                                                    Learn More
                                                </a>
                                            )
                                        )}
                                    </div>
                                </div>
                            </CarouselItem>
                        );
                    })}
                </CarouselContent>
                <CarouselPrevious className="left-4"/>
                <CarouselNext className="right-4"/>
            </Carousel>
        </section>
    );
};

export default BannerSlider;

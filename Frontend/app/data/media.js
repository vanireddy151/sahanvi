const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const folder = process.env.NEXT_PUBLIC_CLOUDINARY_FOLDER || "sahanvi";
const directLogo = "https://res.cloudinary.com/djgftgg1d/image/upload/v1780300399/Logo-transparent_bnjbbe.png";
const directFlower = "https://res.cloudinary.com/djgftgg1d/image/upload/v1780300399/sahanvi-flower-transparent_bgqiqr.png";
const directBannerPerson = "https://res.cloudinary.com/djgftgg1d/image/upload/v1780300399/sahanvi-banner-person_cesgfp.jpg";
const directBannerPerson2 = "https://res.cloudinary.com/djgftgg1d/image/upload/v1780300400/sahanvi-banner-person-2_ajfxna.jpg";
const directStoryVideo = "https://res.cloudinary.com/djgftgg1d/video/upload/c_limit,w_720,q_auto:low,vc_h264/v1780300416/sahanvi-story-video_qfphet.mp4";
const directStoryPoster = "https://res.cloudinary.com/djgftgg1d/video/upload/so_3,c_limit,w_720,q_auto/v1780300416/sahanvi-story-video_qfphet.jpg";
const directMobileHeroVideo2 = "https://res.cloudinary.com/lbiyuajc/video/upload/c_limit,q_auto,vc_auto,w_800/v1785476497/sahanvi/hero/mobile-hero-slide-2.mp4";
const directKalamkariSaree = "";
const directPaithaniYellowSaree = "";

function cloudinaryUrl(type, publicId, fallback, transform = "") {
  if (!cloudName || !publicId) {
    return fallback;
  }

  const transformPath = transform ? `${transform}/` : "";
  return `https://res.cloudinary.com/${cloudName}/${type}/upload/${transformPath}${folder}/${publicId}`;
}

export const media = {
  logo: cloudName ? directLogo : "/assets/Logo-transparent.png",
  flower: cloudName ? directFlower : "/assets/sahanvi-flower-transparent.png",
  bannerPerson: cloudName ? directBannerPerson : "/assets/sahanvi-banner-person.jpeg",
  bannerPerson2: cloudName ? directBannerPerson2 : "/assets/sahanvi-banner-person-2.jpeg",
  welcomeImage: "/assets/sahanvi-welcome.jpg",
  homeSliderImage: "/assets/banaras-saree-slide.jpeg",
  kalamkariSaree: directKalamkariSaree || (cloudName ? directBannerPerson2 : "/assets/sahanvi-banner-person-2.jpeg"),
  paithaniYellowSaree: directPaithaniYellowSaree || (cloudName ? directBannerPerson2 : "/assets/sahanvi-banner-person-2.jpeg"),
  storyVideo: cloudName ? directStoryVideo : "/assets/sahanvi-story-video.mov",
  storyPoster: directStoryPoster,
  mobileHeroVideo2: directMobileHeroVideo2
};

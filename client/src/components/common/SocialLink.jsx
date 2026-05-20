import { isValidUrl } from "../../utils/contactFormatter";

const SocialLink = ({ url, icon: Icon, size = 17, className = "" }) => {
  if (!isValidUrl(url)) {
    return (
      <span title="Link not available" className="inline-flex cursor-default opacity-40">
        <Icon size={size} className={className} />
      </span>
    );
  }

  return (
    <a
      href={url}
      onClick={(e) => e.stopPropagation()}
      title={url}
      target="_blank"
      rel="noopener noreferrer"
    >
      <Icon
        size={size}
        className={`text-gray-400 transition-colors delay-75 cursor-pointer hover:text-blue-500 ${className}`}
      />
    </a>
  );
};

export default SocialLink;

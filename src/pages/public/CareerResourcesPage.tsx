import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { SeoHead } from '../../components/SeoHead';
import { formatReadableDate, resolvePublicAssetUrl } from '../../utils/deterministic';

export function CareerResourcesPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { careerResources } = usePublicData();

  if (slug) {
    const article = careerResources.find((a) => a.slug === slug);
    if (!article) {
      return (
        <div className="max-w-3xl mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-display font-bold text-[#101828] dark:text-white">
            Guide Not Found
          </h1>
          <Link
            to="/career-resources"
            className="mt-4 inline-block text-sm font-semibold text-[#0B7A66] dark:text-[#2DD4BF]"
          >
            ← Back to Career Resources
          </Link>
        </div>
      );
    }
    return (
      <>
        <SeoHead
          title={`${article.title} | YugalHire Career Resources`}
          description={article.excerpt}
          canonicalPath={`/career-resources/${article.slug}`}
        />
        <article className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
          <Link
            to="/career-resources"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B7A66] dark:text-[#2DD4BF] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> All Career Resources
          </Link>
          <div className="mt-6 text-xs text-[#667085] dark:text-slate-400">
            <span className="font-semibold text-[#0B7A66] dark:text-[#2DD4BF]">{article.category}</span>
            {' · '}
            <span>{article.read_time || '5 min read'}</span>
            {' · '}
            <span className="tabular-nums">{formatReadableDate(article.published_at)}</span>
          </div>
          <h1 className="mt-3 yh-page-title font-display font-bold text-[#101828] dark:text-white">
            {article.title}
          </h1>
          <p className="mt-4 text-base text-[#475467] dark:text-slate-300 leading-relaxed">
            {article.excerpt}
          </p>
          {article.image_url && (
            <div className="mt-8 aspect-[16/9] rounded-xl overflow-hidden border border-[#E4E7EC] dark:border-[#232F46] bg-[#F2F5FA] dark:bg-[#172033]">
              <img
                src={resolvePublicAssetUrl(article.image_url)}
                alt={article.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className="mt-8 space-y-5 text-[15.5px] text-[#344054] dark:text-slate-300 leading-relaxed whitespace-pre-line">
            {article.content}
          </div>
        </article>
      </>
    );
  }

  return (
    <>
      <SeoHead
        title="Career Resources & Preparation Guides | YugalHire"
        description="Read structured career guides on ATS resumes, verifying off-campus drives, corporate apprenticeships, and interview preparation."
        canonicalPath="/career-resources"
      />

      <div className="bg-white dark:bg-[#101828] border-b border-[#E4E7EC] dark:border-[#232F46]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <nav aria-label="Breadcrumb" className="text-xs text-[#667085] dark:text-slate-400 flex items-center gap-2">
            <Link to="/" className="hover:text-[#0B7A66] dark:hover:text-[#2DD4BF]">Home</Link>
            <span>/</span>
            <span className="text-[#101828] dark:text-white font-medium">Career Resources</span>
          </nav>
          <h1 className="mt-3 yh-page-title font-display font-bold text-[#101828] dark:text-white">
            Career Resources
          </h1>
          <p className="mt-2 text-sm text-[#667085] dark:text-slate-400 max-w-2xl">
            Editorial playbooks covering official job verification, ATS resume alignment, and interview strategies for freshers and early-career engineers.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {careerResources.map((article) => (
            <Link
              key={article.id}
              to={`/career-resources/${article.slug}`}
              className="group yh-card-interactive bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-[#F2F5FA] dark:bg-[#172033] overflow-hidden">
                {article.image_url ? (
                  <img
                    src={resolvePublicAssetUrl(article.image_url)}
                    alt={article.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                ) : (
                  <div className="w-full h-full bg-[#101828]" />
                )}
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-[#667085] dark:text-slate-400">
                    <span className="font-semibold text-[#0B7A66] dark:text-[#2DD4BF]">
                      {article.category}
                    </span>
                    {' · '}
                    <span>{article.read_time || '5 min read'}</span>
                    {' · '}
                    <span className="tabular-nums">{formatReadableDate(article.published_at)}</span>
                  </div>
                  <h2 className="mt-2 text-base font-display font-bold text-[#101828] dark:text-white group-hover:text-[#0B7A66] dark:group-hover:text-[#2DD4BF] leading-snug">
                    {article.title}
                  </h2>
                  <p className="mt-2 text-sm text-[#475467] dark:text-slate-300 line-clamp-3 leading-relaxed">
                    {article.excerpt}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#F2F5FA] dark:border-[#1D2939] text-xs font-semibold text-[#101828] dark:text-white">
                  Read guide →
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}

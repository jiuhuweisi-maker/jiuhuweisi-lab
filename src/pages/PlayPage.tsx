import { Suspense, lazy } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, CheckCircle2, Info } from 'lucide-react';
import { STATUS_META, getProjectBySlug } from '../data/projects';
import { StockPlayground } from '../games/stock-price-reveal/StockPlayground';
import { IframeExperienceShell } from '../components/IframeExperienceShell';
import { ProjectPreviewGraphic } from '../components/ProjectPreviewGraphic';

const MonolithStackGame = lazy(
  () => import('../games/monolith-stack/MonolithStackGame')
);

export function PlayPage() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const fromSearch =
    (location.state as { fromSearch?: string } | null)?.fromSearch || '';
  const backTo = fromSearch ? `/${fromSearch}#projects` : '/';

  const project = slug ? getProjectBySlug(slug) : undefined;

  if (!project) {
    return (
      <main id="main-content" className="page-container py-20 text-center">
        <h1 className="text-[28px] font-semibold text-[#1d1d1f]">未找到这个作品</h1>
        <p className="mt-2 text-[15px] text-[#6e6e73]">
          该项目可能已下线或链接有误，请返回作品集浏览其他内容。
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#1d1d1f] px-5 text-[14px] font-medium text-white hover:bg-black"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>返回作品集</span>
        </Link>
      </main>
    );
  }

  const statusMeta = STATUS_META[project.status];

  return (
    <main id="main-content" className="page-container play-page-main py-8 pb-20 sm:py-10">
      {/* 顶部返回与项目信息栏 */}
      <div className="play-page-header mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <Link
            to={backTo}
            className="btn-interactive inline-flex min-h-[34px] items-center gap-1.5 text-[13px] font-medium text-[#585b68] hover:text-[#1d1e26]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>返回作品集</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-[clamp(24px,3.2vw,34px)] font-semibold tracking-tight text-[#1d1e26]">
              {project.title}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${statusMeta.badgeClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>
          </div>
          <p className="play-page-desc zh-copy mt-1.5 max-w-[68ch] text-[14.5px] text-[#585b68]">
            {project.description}
          </p>
        </div>

        {project.repoUrl && (
          <a
            href={project.repoUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-black/[0.09] bg-white px-4 text-[13px] font-medium text-[#1d1d1f] shadow-[var(--shadow-card)] transition hover:bg-black/[0.04]"
          >
            <span>GitHub 仓库</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      {/* 核心体验分发 */}
      {project.launch.mode === 'internal' &&
        project.launch.internalId === 'stock-price-reveal' && <StockPlayground />}

      {project.launch.mode === 'internal' &&
        project.launch.internalId === 'monolith-stack' && (
          <Suspense
            fallback={
              <div className="flex h-[62dvh] min-h-[430px] max-h-[780px] sm:h-[74dvh] sm:min-h-[520px] w-full items-center justify-center rounded-[24px] border border-black/[0.08] bg-[#f4f3ef] text-[13.5px] text-[#585b68]">
                正在加载 3D 静物棚…
              </div>
            }
          >
            <MonolithStackGame />
          </Suspense>
        )}

      {project.launch.mode === 'iframe' && project.launch.url && (
        <IframeExperienceShell
          title={project.title}
          url={project.launch.url}
          runtimeNote={project.launch.runtimeNote}
          heightClass={
            project.launch.url.startsWith('/')
              ? 'play-iframe-game'
              : undefined
          }
          loadingHint={
            project.launch.url.startsWith('/')
              ? '正在加载本地独立游戏页面，通常 1 秒内即可就绪。'
              : undefined
          }
        />
      )}

      {project.launch.mode === 'external' && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <div className="overflow-hidden rounded-[24px] border border-black/[0.07] bg-white shadow-[var(--shadow-card)]">
            <div className="aspect-[16/10] w-full border-b border-black/[0.06]">
              <ProjectPreviewGraphic
                kind={project.preview.kind}
                image={project.preview.image}
                alt={project.preview.alt}
                title={project.title}
              />
            </div>
            <div className="p-6">
              <div className="flex flex-wrap gap-2">
                {project.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-[#f5f5f7] px-3 py-1 text-[12px] font-medium text-[#515154]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              {project.launch.runtimeNote && (
                <div className="mt-4 flex items-start gap-2 rounded-xl bg-[#f5f5f7] p-3.5 text-[13px] leading-relaxed text-[#515154]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0071e3]" />
                  <span>{project.launch.runtimeNote}</span>
                </div>
              )}
              <div className="mt-5 flex flex-wrap gap-3">
                <a
                  href={project.launch.url || project.repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#0071e3] px-5 text-[14px] font-medium text-white transition hover:bg-[#0077ed]"
                >
                  <span>打开 GitHub 仓库</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
                <Link
                  to={backTo}
                  className="inline-flex min-h-[42px] items-center rounded-full border border-black/[0.09] bg-[#f5f5f7] px-5 text-[14px] font-medium text-[#1d1d1f] transition hover:bg-black/[0.07]"
                >
                  返回列表
                </Link>
              </div>
            </div>
          </div>

          <div className="rounded-[24px] border border-black/[0.07] bg-white p-6 shadow-[var(--shadow-card)] sm:p-7">
            <h2 className="text-[18px] font-semibold text-[#1d1d1f]">作品亮点</h2>
            <ul className="mt-4 space-y-3.5">
              {project.highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-[14.5px] leading-relaxed text-[#515154]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 border-t border-black/[0.06] pt-4 text-[12px] text-[#86868b]">
              最近更新：{project.updatedAt}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

export default PlayPage;

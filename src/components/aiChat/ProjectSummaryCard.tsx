import React from 'react';
import { BarChart3, CheckCircle2, Clock, HelpCircle, Lightbulb, Sparkles } from 'lucide-react';
import { ProjectSummary } from '../../store/aiChatStore';
import styles from './ProjectSummaryCard.module.css';

interface ProjectSummaryCardProps {
    summary: ProjectSummary;
}

const ProjectSummaryCard: React.FC<ProjectSummaryCardProps> = ({ summary }) => {
    const { totalTasks, todoCount, inProgressCount, doneCount, completedPercent } = summary;

    return (
        <div className={styles.summaryCard}>
            {/* Header: Title and Badge split cleanly */}
            <div className={styles.summaryHeader}>
                <div className={styles.summaryTitle}>
                    <BarChart3 size={18} className={styles.titleIcon} />
                    <h4>Project Analytics</h4>
                </div>
                <div className={styles.completionBadge}>
                    <Sparkles size={13} />
                    <span>{completedPercent}% Done</span>
                </div>
            </div>

            {/* Status Breakdown: compact stat rows (charts live on the Analytics page) */}
            <div className={styles.chartSection}>
                <div className={styles.chartLegend}>
                    <div className={styles.legendItem}>
                        <div className={styles.legendLeft}>
                            <BarChart3 size={14} className={styles.legendIcon} />
                            <span className={styles.legendText}>Total Tasks</span>
                        </div>
                        <strong className={styles.legendCount}>{totalTasks}</strong>
                    </div>

                    <div className={styles.legendItem}>
                        <div className={styles.legendLeft}>
                            <span className={styles.legendDot} style={{ backgroundColor: 'var(--color-violet)' }} />
                            <HelpCircle size={14} className={styles.legendIcon} />
                            <span className={styles.legendText}>To Do</span>
                        </div>
                        <strong className={styles.legendCount}>{todoCount}</strong>
                    </div>

                    <div className={styles.legendItem}>
                        <div className={styles.legendLeft}>
                            <span className={styles.legendDot} style={{ backgroundColor: 'var(--color-blue)' }} />
                            <Clock size={14} className={styles.legendIcon} />
                            <span className={styles.legendText}>In Progress</span>
                        </div>
                        <strong className={styles.legendCount}>{inProgressCount}</strong>
                    </div>

                    <div className={styles.legendItem}>
                        <div className={styles.legendLeft}>
                            <span className={styles.legendDot} style={{ backgroundColor: 'var(--color-green)' }} />
                            <CheckCircle2 size={14} className={styles.legendIcon} />
                            <span className={styles.legendText}>Completed</span>
                        </div>
                        <strong className={styles.legendCount}>{doneCount}</strong>
                    </div>
                </div>
            </div>

            {/* Attention Tasks */}
            {summary.attentionTasks && summary.attentionTasks.filter(t => t?.title).length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                    <h4 className="flex items-center gap-2 font-medium text-amber-900">
                        ⚠️ Tasks Requiring Attention
                    </h4>
                    <div className="mt-2 flex flex-col gap-1.5">
                        {summary.attentionTasks.filter(t => t?.title).map((task, index) => (
                            <div key={task.id || index} className="flex items-start gap-2 text-sm text-amber-800">
                                <span>📌</span>
                                <div className="flex flex-col">
                                    <span className="font-medium">{task.title}</span>
                                    {task.reason && (
                                        <span className="text-xs text-amber-600/80">{task.reason}</span>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Recommendations */}
            {summary.recommendations && summary.recommendations.length > 0 && (
                <div className={styles.recommendationBox}>
                    <div className={styles.sectionHeader}>
                        <Lightbulb size={15} className={styles.lightbulbIcon} />
                        <span>Recommendations</span>
                    </div>
                    <ul className={styles.bulletList}>
                        {summary.recommendations.map((rec, index) => (
                            <li key={index} className={styles.bulletItem}>
                                <span className={styles.bulletDot}>💡</span>
                                <span>{rec}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

export default ProjectSummaryCard;
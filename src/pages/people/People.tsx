import { useShallow } from "zustand/react/shallow";
import { UserMinus, Users } from "lucide-react";
import { toast } from "../../utils/toaster";
import { useUpdateUser } from "../../hooks/users/useUpdateUser";
import { useProjectUsers } from "../../hooks/project/useProjectUsers";
import { useProfileStore } from "../../store/profileStore";
import { CustomUserIcon, CopyIcon } from '../../ui';
import SearchMember from "../../components/searchMember/SearchMember";
import Loader from "../../components/loader/Loader";
import ActiveIconWrapper from "../../components/activeIcon/ActiveIconWrapper";
import styles from "./People.module.css";

const People = () => {
    const { profile, editProfile } = useProfileStore(useShallow((state) => ({
        profile: state.profile, editProfile: state.editProfile
    })));

    const memberIds = profile?.reservedMembers ?? [];
    const { data: reservedMembers, isPending } = useProjectUsers(memberIds);
    const isLoadingMembers = isPending && memberIds.length > 0;
    const { mutate: updateProfile, isPending: isUpdating } = useUpdateUser();

    const handleRemoveReservedMember = (memberId: string) => {
        if (!profile?.uid)
            return toast.error('Profile not found!');

        const updatedReservedMembers = profile.reservedMembers.filter(mId => mId !== memberId);
        updateProfile({
            uid: profile.uid,
            reservedMembers: updatedReservedMembers
        }, {
            onSuccess: () => {
                editProfile({ reservedMembers: updatedReservedMembers });
                toast.success('Contact removed!');
            },
            onError: () => toast.error('Failed to remove contact.')
        });
    };

    return (
        <div className={styles.main}>
            <SearchMember />
            <div className={styles.contactsSection}>
                <h2 className={styles.sectionTitle}>My Contacts</h2>
                {isLoadingMembers ? (
                    <Loader label="Loading contacts..." variant="section"/>
                ) : (
                    <ul>
                        {reservedMembers && reservedMembers.length > 0 ? (
                            reservedMembers.map((m) => (
                                <li key={m.uid} className={styles.element}>
                                    <div className={styles.userInfo}>
                                        <CustomUserIcon title={m.displayName ? m.displayName[0] : 'U'}
                                                        backgroundColor={m.iconColor}/>
                                        <div className={styles.userMeta}>
                                            <h3 className={styles.userEmail}>{m.email}</h3>
                                            <span className={styles.userRole}>{m.role || 'Member'}</span>
                                        </div>
                                    </div>
                                    <div className={styles.buttonsContainer}>
                                        <ActiveIconWrapper onClick={() => {}} ariaLabel="Copy user email">
                                            <CopyIcon
                                                copyValue={m.email ?? ''}
                                                toastValue={'Email copied!'}
                                                size={20}
                                            />
                                        </ActiveIconWrapper>
                                        <UserMinus
                                            size={28}
                                            className={`${styles.deleteBtn}`}
                                            onClick={() => !isUpdating && handleRemoveReservedMember(m.uid)}
                                        />
                                    </div>
                                </li>
                            ))
                        ) : (
                            <div className={styles.emptyState}>
                                <Users size={32} className={styles.emptyStateIcon}/>
                                <p className={styles.noData}>No team members yet.</p>
                            </div>
                        )}
                    </ul>
                )}
            </div>
        </div>
    );
};

export default People;
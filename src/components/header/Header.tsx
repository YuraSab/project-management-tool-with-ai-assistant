import { useState}  from "react";
import { HighlightColor, IconColor } from "../../types/user.ts";
import { getColor } from "../../utils/colorThemeSelector.ts";
import { useProfileStore } from "../../store/profileStore.ts";
import { CustomUserIcon, CustomNavLink } from '../../ui';
import BurgerMenu from "../burgerMenu/BurgerMenu.tsx";
import styles from "./Header.module.css";

const Header = () => {
    const profile = useProfileStore((state) => state.profile);
    const highlightColor = profile?.highlightColor ?? HighlightColor.Purple;
    const iconColor = profile?.iconColor ?? IconColor.Purple;
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    return (
        <header className={styles.main} style={{ borderColor: getColor(highlightColor) }}>
            <BurgerMenu
                onClick={() => setIsMenuOpen((prev) => !prev)}
                ariaLabel={isMenuOpen ? "Close menu" : "Open menu"}
                variant="toggle"
                isOpen={isMenuOpen}
                size={26}
                className={styles.burgerBtn}
            />
            {isMenuOpen && (
                <div className={styles.backdrop} onClick={() => setIsMenuOpen(false)}></div>
            )}
            <nav className={`${styles.navigation} ${isMenuOpen ? styles.navigationOpen : ''}`}>
                <CustomNavLink to="/projects" onClick={() => setIsMenuOpen(false)}>
                    Projects
                </CustomNavLink>
                <CustomNavLink to="/people" onClick={() => setIsMenuOpen(false)}>
                    People
                </CustomNavLink>
            </nav>
            <CustomNavLink 
                to="/profile"
                variant="container"
                onClick={() => setIsMenuOpen(false)}
            >
                <CustomUserIcon
                    title={profile ? profile.displayName : "User"}
                    backgroundColor={iconColor}
                    size={36}
                />
            </CustomNavLink>
        </header>
    );
};

export default Header;
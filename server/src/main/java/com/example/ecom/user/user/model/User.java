package com.example.ecom.user.user.model;
import com.example.ecom.common.model.AuditableEntity;

import com.example.ecom.user.user.enums.Gender;
import com.example.ecom.common.enums.Permission;
import com.example.ecom.common.enums.UserStatus;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.HashSet;
import java.util.Set;
import java.util.stream.Collectors;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class User extends AuditableEntity {

    private String name;

    @Column(nullable = false)
    private String email;

    @Column(nullable = false)
    private String password;

    @Enumerated(EnumType.ORDINAL)
    @JdbcTypeCode(SqlTypes.SMALLINT)
    private Gender gender;

    private String image;

    @ManyToMany
    @JoinTable(
            name = "user_roles",
            joinColumns = @JoinColumn(name = "user_id"),
            inverseJoinColumns = @JoinColumn(name = "role_id")
    )
    private Set<Role> roles = new HashSet<>();

    @Enumerated(EnumType.STRING)
    private UserStatus status = UserStatus.NOT_VERIFIED;

    private Boolean deleted = false;

    public boolean isNotActive() {
        return status != UserStatus.ACTIVE || Boolean.TRUE.equals(deleted);
    }

    public boolean isEnabled() {
        return status == UserStatus.ACTIVE && !Boolean.TRUE.equals(deleted);
    }

    public Set<String> getRoleValues() {
        return roles.stream()
                .map(Role::getName)
                .collect(Collectors.toSet());
    }

    public Set<String> getPermissionValues() {
        return roles.stream()
                .flatMap(role -> role.getPermissions().stream())
                .map(Permission::getValue)
                .collect(Collectors.toSet());
    }
}

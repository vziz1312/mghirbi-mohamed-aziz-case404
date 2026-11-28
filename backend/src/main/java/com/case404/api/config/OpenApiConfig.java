package com.case404.api.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Title and description shown at the top of Swagger UI. */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI case404OpenApi() {
        return new OpenAPI().info(new Info()
                .title("CASE/404 API")
                .version("0.1.0")
                .description("REST API of CASE/404, a case-file manager for detectives: "
                        + "cases, suspects and evidence."))
                // Adds the "Authorize" button in Swagger UI: paste the token from /api/auth/login
                .components(new Components().addSecuritySchemes("bearerAuth",
                        new SecurityScheme().type(SecurityScheme.Type.HTTP)
                                .scheme("bearer").bearerFormat("JWT")));
    }
}

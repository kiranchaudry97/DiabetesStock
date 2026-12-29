
package be.ehb.diabetesstock.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DefectReportStatusRequest(

        @NotBlank
        @Size(max = 30)
        String status

) {}
